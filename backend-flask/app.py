# app.py
from flask import Flask, request, jsonify
from flask_cors import CORS
from db import users, geojsons, plans
import cv2
import numpy as np
from image_processor import segment_lawn_and_sprinklers
from optimizer import generate_optimized_plan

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
    file_bytes = np.frombuffer(file.read(), np.uint8)
    img = cv2.imdecode(file_bytes, cv2.IMREAD_COLOR)
    if img is None:
        return jsonify({"error": "Invalid image"}), 400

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
    print("📥 [Flask] Incoming /api/geojson/save:", data)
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
        plan = generate_optimized_plan(geojson, config)
        plan_id = plans.insert_one({
            "sessionId": session_id,
            "plan": plan
        }).inserted_id
        print(f"✅ [Optimizer] Plan generated and saved for session {session_id} with id={plan_id}")
        return jsonify({
            "success": True,
            "message": "Optimization complete and saved",
            "planId": str(plan_id),
            "plan": plan
        })
    except Exception as e:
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
    print("📥 [Flask] Incoming /api/plan/save:", data)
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
# 🚀 Run Server
# ==========================================================
if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5050)