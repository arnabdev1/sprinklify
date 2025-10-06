# app.py
from flask import Flask, request, jsonify
from flask_cors import CORS
from db import users, geojsons, plans
import cv2
import numpy as np
from image_processor import segment_lawn_and_sprinklers
from optimizer import generate_optimized_plan
from drone_ml.video_processor import extract_frames
from drone_ml.segmentor import segment_frames
from drone_ml.polygonizer import aggregate_masks, mask_to_polygon, polygon_to_geojson
import tempfile
import os
import io
import base64
import matplotlib
# Use non-interactive backend for server-side rendering
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.path import Path as MplPath

app = Flask(__name__)
CORS(app, origins=["http://localhost:5173"], supports_credentials=True)


# ==========================================================
# 🏠 Root
# ==========================================================
@app.route("/")
def home():
    return jsonify({"message": "Hello from Flask!"})


# ==========================================================
# 👤 Authentication
# ==========================================================
@app.route("/api/signup", methods=["POST"])
def signup():
    data = request.get_json()
    email = data.get("email")
    password = data.get("password")

    if users.find_one({"email": email}):
        return jsonify({"success": False, "message": "User already exists"}), 400

    users.insert_one({"email": email, "password": password})
    return jsonify({"success": True, "message": "Signup successful"})


@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json()
    email = data.get("email")
    password = data.get("password")

    user = users.find_one({"email": email})
    if not user:
        return jsonify({"success": False, "message": "User not found"}), 404
    if user["password"] != password:
        return jsonify({"success": False, "message": "Incorrect password"}), 401

    return jsonify({"success": True, "message": "Login successful"})


# ==========================================================
# 🌿 Image → GeoJSON (auto-save only)
# ==========================================================
@app.route("/image-to-geojson", methods=["POST"])
def image_to_geojson():
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded"}), 400

    file = request.files["file"]

    # Read raw bytes
    data = file.read()
    if not data:
        return jsonify({"error": "Empty file uploaded"}), 400

    # Try OpenCV decoding from numpy buffer
    img = None
    try:
        arr = np.frombuffer(data, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    except Exception as e:
        print('[image_to_geojson] cv2.imdecode error:', e)

    # If OpenCV failed to decode, try Pillow as fallback
    if img is None:
        try:
            from PIL import Image
            import io as _io
            pil = Image.open(_io.BytesIO(data)).convert('RGB')
            img = cv2.cvtColor(np.array(pil), cv2.COLOR_RGB2BGR)
        except Exception as e:
            print('[image_to_geojson] Pillow fallback failed:', e)
            return jsonify({"error": "Could not decode uploaded image"}), 400

    try:
        lawn_width_cm = float(request.form.get("lawn_width_cm", 500))
        lawn_height_cm = float(request.form.get("lawn_height_cm", 300))
        sprinkler_range_cm = float(request.form.get("sprinkler_range_cm", 100))
        session_id = request.form.get("sessionId")
        if not session_id:
            return jsonify({"error": "sessionId required"}), 400
    except ValueError:
        return jsonify({"error": "Invalid dimension values"}), 400

    geojson = segment_lawn_and_sprinklers(img, lawn_width_cm, lawn_height_cm, sprinkler_range_cm)
    geo_id = geojsons.insert_one({"sessionId": session_id, "geojson": geojson}).inserted_id
    print(f"✅ [Flask] Image converted → GeoJSON saved with id={geo_id}")

    return jsonify({"success": True, "geojson": geojson})


# ==========================================================
# 💾 Direct GeoJSON Save (called by Spring)
# ==========================================================
@app.route("/api/geojson/save", methods=["POST"])
def save_geojson():
    data = request.get_json()
    session_id = data.get("sessionId")
    geojson = data.get("geojson")

    if not session_id or not geojson:
        return jsonify({"success": False, "message": "sessionId and geojson required"}), 400

    geo_id = geojsons.insert_one({"sessionId": session_id, "geojson": geojson}).inserted_id
    print(f"✅ [Flask] GeoJSON saved from Spring with id={geo_id} for session={session_id}")

    return jsonify({"success": True, "message": "GeoJSON saved"})


# ==========================================================
# 🧠 GeoJSON → Plan (Generate + Save to DB)
# ==========================================================
@app.route("/api/optimizer/plan", methods=["POST"])
def optimizer_plan():
    payload = request.get_json(silent=True)
    if not payload or "geojson" not in payload or "config" not in payload or "sessionId" not in payload:
        return jsonify({
            "success": False,
            "message": "Request must include 'sessionId', 'geojson', and 'config'"
        }), 400

    session_id = payload["sessionId"]
    geojson = payload["geojson"]
    config = payload["config"]

    try:
        config = dict(config)
        config['_sessionId'] = session_id
        plan = generate_optimized_plan(geojson, config)
        plan_id = plans.insert_one({"sessionId": session_id, "plan": plan}).inserted_id
        print(f"✅ [Optimizer] Plan generated and saved for session {session_id} with id={plan_id}")
        return jsonify({
            "success": True,
            "message": "Optimization complete and saved",
            "planId": str(plan_id),
            "plan": plan
        })
    except Exception as e:
        print(f"❌ [Optimizer] Error: {e}")
        return jsonify({
            "success": False,
            "message": f"Optimizer error: {str(e)}"
        }), 500


# ==========================================================
# 💾 Direct Plan Save (called by Spring after optimizer)
# ==========================================================
@app.route("/api/plan/save", methods=["POST"])
def save_plan():
    data = request.get_json()
    session_id = data.get("sessionId")
    plan = data.get("plan")

    if not session_id or not plan:
        return jsonify({"success": False, "message": "sessionId and plan required"}), 400

    try:
        plan_id = plans.insert_one({"sessionId": session_id, "plan": plan}).inserted_id
        print(f"✅ [Flask] Plan saved with id={plan_id} for session={session_id}")
        return jsonify({"success": True, "message": "Plan saved", "planId": str(plan_id)})
    except Exception as e:
        print(f"❌ [Flask] Failed to save plan: {e}")
        return jsonify({"success": False, "message": "DB insert failed"}), 500


# ==========================================================
# 🚁 Video → GeoJSON (Drone Feature)
# ==========================================================
@app.route("/video-to-geojson", methods=["POST"])
def video_to_geojson():
    if "file" not in request.files:
        return jsonify({"error": "No video file provided"}), 400

    video_file = request.files["file"]
    with tempfile.NamedTemporaryFile(delete=False, suffix=".mp4") as temp_video:
        video_path = temp_video.name
        video_file.save(video_path)

    try:
        temp_frames_dir = tempfile.mkdtemp(prefix="frames_")
        frames_dir, count = extract_frames(video_path, temp_frames_dir, fps=1)
        if count == 0:
            return jsonify({"error": "No frames extracted"}), 400

        masks = segment_frames(frames_dir)
        if not masks:
            return jsonify({"error": "No masks generated"}), 400

        agg = aggregate_masks(masks)
        coords = mask_to_polygon(agg)
        if not coords:
            return jsonify({"error": "No polygon found"}), 400

        geojson = polygon_to_geojson(coords)
        session_id = request.form.get("sessionId")
        if session_id:
            geojsons.insert_one({"sessionId": session_id, "geojson": geojson})

        return jsonify({"success": True, "geojson": geojson})

    finally:
        if os.path.exists(video_path):
            os.remove(video_path)


# ==========================================================
# 🌡️ Lawn Coverage Heatmap Generation
# ==========================================================
@app.route('/api/coverage/heatmap', methods=['POST'])
def coverage_heatmap():
    payload = request.get_json(silent=True)
    if not payload:
        return jsonify({"success": False, "message": "JSON payload required"}), 400

    geojson = payload.get('geojson')
    sprinklers = payload.get('sprinklers', [])
    resolution_m = float(payload.get('resolution_m', 0.5))
    use_matlab = bool(payload.get('use_matlab', False))

    if not geojson or 'coordinates' not in geojson:
        return jsonify({"success": False, "message": "geojson polygon required"}), 400

    # MATLAB engine fallback
    if use_matlab:
        try:
            import matlab.engine
            eng = matlab.engine.start_matlab()
            eng.eval("disp('MATLAB engine invoked - implement your MATLAB function here')", nargout=0)
            eng.quit()
            return jsonify({"success": True, "message": "MATLAB engine invoked"})
        except Exception as e:
            print("[Heatmap] MATLAB unavailable, fallback to Python:", e)

    try:
        # Extract polygon coordinates
        coords = geojson.get('coordinates', [])
        if not coords or len(coords) == 0:
            return jsonify({"success": False, "message": "Invalid polygon coordinates"}), 400

        ring = coords[0]
        poly_pts = [(float(p[0]), float(p[1])) for p in ring]

        xs = [p[0] for p in poly_pts]
        ys = [p[1] for p in poly_pts]
        minx, maxx = min(xs), max(xs)
        miny, maxy = min(ys), max(ys)

        step = float(resolution_m)
        gx = np.arange(minx, maxx + step, step)
        gy = np.arange(miny, maxy + step, step)
        XX, YY = np.meshgrid(gx, gy)
        pts = np.vstack([XX.ravel(), YY.ravel()]).T

        path = MplPath(poly_pts)
        inside = path.contains_points(pts)

        contrib = np.zeros(len(pts), dtype=float)
        for s in sprinklers:
            sx = float(s.get('x'))
            sy = float(s.get('y'))
            rng = float(s.get('range_m', s.get('range_cm', 0)))
            if rng > 50:
                rng /= 100.0

            start_deg = float(s.get('start_deg', 0))
            end_deg = float(s.get('end_deg', 360))

            dx = pts[:, 0] - sx
            dy = pts[:, 1] - sy
            dists = np.sqrt(dx*dx + dy*dy)
            angles = (np.degrees(np.arctan2(dy, dx)) + 360.0) % 360.0

            if start_deg <= end_deg:
                arc_mask = (angles >= start_deg) & (angles <= end_deg)
            else:
                arc_mask = (angles >= start_deg) | (angles <= end_deg)

            within_range = dists <= rng
            with np.errstate(divide='ignore', invalid='ignore'):
                falloff = 1.0 - (dists / (rng + 1e-9))**2
                falloff = np.clip(falloff, 0.0, 1.0)

            contrib += falloff * within_range.astype(float) * arc_mask.astype(float)

        contrib[~inside] = 0.0
        cov_matrix = np.clip(contrib, 0.0, 1.0).reshape(YY.shape)

        fig, ax = plt.subplots(figsize=(6, 4), dpi=100)
        im = ax.imshow(cov_matrix, cmap='viridis', origin='lower', extent=[minx, maxx, miny, maxy])
        ax.plot([p[0] for p in poly_pts] + [poly_pts[0][0]],
                [p[1] for p in poly_pts] + [poly_pts[0][1]],
                color='white', linewidth=1.2)
        for s in sprinklers:
            ax.scatter([float(s.get('x'))], [float(s.get('y'))], c='red', s=20)
        fig.colorbar(im, ax=ax, fraction=0.046, pad=0.04, label='Coverage (0-1)')
        ax.set_title('Lawn Coverage Heatmap')

        buf = io.BytesIO()
        fig.tight_layout()
        fig.savefig(buf, format='png', bbox_inches='tight')
        plt.close(fig)
        buf.seek(0)
        img_b64 = base64.b64encode(buf.read()).decode('ascii')

        return jsonify({
            "success": True,
            "width": int(XX.shape[1]),
            "height": int(XX.shape[0]),
            "coverage_matrix": cov_matrix.round(3).tolist(),
            "image_base64": "data:image/png;base64," + img_b64
        })
    except Exception as e:
        print('[Heatmap] Error', e)
        return jsonify({"success": False, "message": str(e)}), 500


if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5050)