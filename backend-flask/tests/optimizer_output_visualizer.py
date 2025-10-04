import cv2
import json
import math
import numpy as np
from shapely.geometry import shape

# =========================
# CONFIG
# =========================
PLAN_JSON_FILE = "plan_3.json"     # Optimizer output (loopA or loopB)
GEOJSON_FILE = "input_3.geojson"   # Optional (to draw lawn polygons)
LOOPS = 5

# Visual style
SECTOR_ALPHA = 0.30
SECTOR_COLOR = (255, 200, 200)   # spray sector fill
LAWN_EDGE = (0, 255, 0)
LAWN_FILL = (200, 255, 200)
SPRINKLER_DOT = (255, 0, 0)
RANGE_CIRCLE = (200, 200, 200)

# =========================
# HELPERS
# =========================

def load_json_or_dict(path_or_dict):
    if isinstance(path_or_dict, dict):
        return path_or_dict
    with open(path_or_dict, "r") as f:
        return json.load(f)

def get_plan_root(plan_json):
    """
    Handle all forms:
    - {"message": "...", "plan": {"loopA": {...}}}
    - {"loopA": {...}, "loopB": {...}}
    - Direct plan {...}
    """
    if "plan" in plan_json:
        p = plan_json["plan"]
        if "loopA" in p or "loopB" in p:
            return p.get("loopA") or p.get("loopB")
        return p
    if "loopA" in plan_json or "loopB" in plan_json:
        return plan_json.get("loopA") or plan_json.get("loopB")
    return plan_json

def get_flow_01(action):
    """Use flow_level_0_10 if present; fallback to flow_level or flow_01."""
    if "flow_level_0_10" in action:
        return float(action["flow_level_0_10"]) / 10.0
    if "flow_level" in action:
        return float(action["flow_level"]) / 10.0
    return float(action.get("flow_01", 0.0))

def draw_spray_sector(img, center, angle_deg, radius_px, width_deg=30, alpha=SECTOR_ALPHA):
    """
    Draw a filled circular sector with the given radius.
    OpenCV angles: degrees CCW from +x axis; invert to match 0°=east, cw rotation.
    """
    cx, cy = center
    start_angle = -angle_deg - width_deg/2.0
    end_angle   = -angle_deg + width_deg/2.0

    overlay = img.copy()
    cv2.ellipse(
        overlay,
        (int(cx), int(cy)),
        (int(radius_px), int(radius_px)),
        0,
        start_angle,
        end_angle,
        SECTOR_COLOR,
        -1
    )
    return cv2.addWeighted(overlay, alpha, img, 1 - alpha, 0)

# =========================
# MAIN
# =========================

def run_demo(plan_json, geojson=None, loops=1, output_video="sprinkler_demo.mp4"):
    """
    Visualize the plan. Beam radius scales with flow:
      radius = range_cm * flow_01
    If geojson is provided, lawn polygons are drawn as background.
    """
    plan = get_plan_root(plan_json)
    sprinklers = plan["sprinklers"]
    timeline = plan["timeline"]
    meta = plan.get("meta", {})

    dt_s = float(meta.get("dt_s", 1.0))
    angle_width = float(meta.get("angle_width_deg", 30.0)) or 30.0

    # ----- Canvas sizing -----
    all_x = [s["x_cm"] for s in sprinklers]
    all_y = [s["y_cm"] for s in sprinklers]
    all_r = [s.get("range_cm", 0) for s in sprinklers]

    max_x = max(all_x) + (max(all_r) if all_r else 0) + 50
    max_y = max(all_y) + (max(all_r) if all_r else 0) + 50

    # Include lawn polygon bounds if present
    if geojson:
        feats = geojson.get("features") or geojson.get("geojson", {}).get("features")
        if feats:
            for f in feats:
                geom = shape(f["geometry"])
                if geom.geom_type == "Polygon":
                    x, y = geom.exterior.xy
                    if len(x) and len(y):
                        max_x = max(max_x, max(x) + 20)
                        max_y = max(max_y, max(y) + 20)

    width = int(math.ceil(max_x))
    height = int(math.ceil(max_y))

    # ----- Static background -----
    base = np.ones((height, width, 3), dtype=np.uint8) * 255

    # Draw lawn polygons if provided
    if geojson:
        feats = geojson.get("features") or geojson.get("geojson", {}).get("features")
        if feats:
            for f in feats:
                geom = shape(f["geometry"])
                if geom.geom_type == "Polygon":
                    coords = np.array(geom.exterior.coords, dtype=np.int32)
                    cv2.polylines(base, [coords], isClosed=True, color=LAWN_EDGE, thickness=2)
                    cv2.fillPoly(base, [coords], color=LAWN_FILL)

    # Draw sprinklers + max range circles
    for s in sprinklers:
        x, y = int(s["x_cm"]), int(s["y_cm"])
        r = int(s.get("range_cm", 0))
        cv2.circle(base, (x, y), 5, SPRINKLER_DOT, -1)
        if r > 0:
            cv2.circle(base, (x, y), r, RANGE_CIRCLE, 1, lineType=cv2.LINE_AA)

    # ----- Video writer -----
    fps = max(1, int(round(1.0 / dt_s)))
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    out = cv2.VideoWriter(output_video, fourcc, fps, (width, height))
    horizon = len(timeline)

    print(f"🎥 Rendering: {horizon} steps × {loops} loops at {fps} fps (dt_s={dt_s}s)")

    # ----- Render -----
    for loop_idx in range(loops):
        for t_idx, step in enumerate(timeline):
            frame = base.copy()
            for action in step["actions"]:
                sid = action["id"]
                angle = float(action["angle_deg"])
                flow01 = get_flow_01(action)
                spr = next(s for s in sprinklers if s["id"] == sid)
                x = int(spr["x_cm"])
                y = int(spr["y_cm"])
                max_r = float(spr.get("range_cm", 0))
                radius = int(round(max_r * flow01))

                if radius > 0 and flow01 > 0.0:
                    frame = draw_spray_sector(frame, (x, y), angle, radius,
                                              width_deg=angle_width, alpha=SECTOR_ALPHA)

            cv2.putText(frame,
                        f"Loop {loop_idx+1}/{loops}  Step {t_idx+1}/{horizon}",
                        (20, 30),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        0.7, (0, 0, 0), 2)

            out.write(frame)

    out.release()
    print(f"✅ Saved to {output_video}")

# =========================
# RUN
# =========================
if __name__ == "__main__":
    plan = load_json_or_dict(PLAN_JSON_FILE)

    try:
        geo = load_json_or_dict(GEOJSON_FILE)
    except Exception:
        geo = None

    run_demo(plan, geojson=geo, loops=LOOPS, output_video="sprinkler_demo_3.mp4")