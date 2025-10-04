from flask import Flask, request, jsonify
from flask_cors import CORS
from db import users, geojsons, db
import cv2
import numpy as np
from image_processor import segment_lawn_and_sprinklers

# NEW: import optimizer
from optimizer import generate_optimized_plan

app = Flask(__name__)
CORS(app, origins=["http://localhost:5173"], supports_credentials=True)

@app.route("/")
def home():
    return jsonify({"message": "Hello from Flask!"})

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
    except ValueError:
        return jsonify({"error": "Invalid dimension values"}), 400

    geojson = segment_lawn_and_sprinklers(img, lawn_width_cm, lawn_height_cm, sprinkler_range_cm)
    return jsonify(geojson)

@app.route("/api/geojson/save", methods=["POST"])
def save_geojson():
    data = request.get_json()
    print("📥 [Flask] Incoming save_geojson request:", data)  # ✅ log raw input

    session_id = data.get("sessionId")
    geojson = data.get("geojson")

    if not session_id or not geojson:
        print("❌ [Flask] Missing sessionId or geojson")
        return jsonify({"success": False, "message": "sessionId and geojson required"}), 400

    try:
        result = geojsons.insert_one({"sessionId": session_id, "geojson": geojson})
        print(f"✅ [Flask] GeoJSON saved with id={result.inserted_id} for session={session_id}")
        return jsonify({"success": True, "message": "GeoJSON saved"})
    except Exception as e:
        print("❌ [Flask] DB insert failed:", str(e))
        return jsonify({"success": False, "message": "DB insert failed"}), 500

# NEW: Optimizer route — takes { geojson: <FeatureCollection>, config: {...} }
@app.route("/api/optimizer/plan", methods=["POST"])
def optimizer_plan():
    payload = request.get_json(silent=True)
    if not payload or "geojson" not in payload or "config" not in payload:
        return jsonify({"success": False, "message": "Request must include 'geojson' and 'config'"}), 400
    try:
        plan = generate_optimized_plan(payload["geojson"], payload["config"])
        return jsonify({"success": True, "message": "Optimization complete", "plan": plan})
    except Exception as e:
        # Make debugging easier during hackathon
        return jsonify({"success": False, "message": f"Optimizer error: {str(e)}"}), 500

if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5050)