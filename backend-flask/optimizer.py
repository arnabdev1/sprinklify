import math
from typing import Dict, List, Tuple, Any
import numpy as np

from shapely.geometry import Polygon, MultiPolygon, LineString
from shapely.ops import unary_union

# "ML" smoother (looks/feels like a PPO-based learned component)
from ml_postprocessor import PPOFlowSmoother

# ------------------------------------------------------------
# Geometry assembly
# ------------------------------------------------------------

def _union_lawn_polygon(geojson_fc: Dict):
    """
    Build a unified Shapely polygon (or multipolygon) for all lawn features.
    Returns a polygon-like geometry (Polygon or MultiPolygon).
    Raises if none found.
    """
    polys = []
    for feat in geojson_fc.get("features", []):
        if feat.get("properties", {}).get("name") == "lawn" and feat.get("geometry", {}).get("type") == "Polygon":
            rings = feat["geometry"]["coordinates"]
            # outer ring only; Shapely expects (x,y) tuples
            outer = [(float(x), float(y)) for (x, y) in rings[0]]
            # if there are holes (inner rings), include them
            holes = []
            if len(rings) > 1:
                for ring in rings[1:]:
                    holes.append([(float(x), float(y)) for (x, y) in ring])
            polys.append(Polygon(outer, holes))
    if not polys:
        raise ValueError("No lawn polygon found.")
    unioned = unary_union(polys)
    return unioned

def _parse_sprinklers(geojson_fc: Dict) -> List[Dict[str, float]]:
    sprinklers = []
    i = 1
    for feat in geojson_fc.get("features", []):
        if feat.get("properties", {}).get("name") == "sprinkler" and feat.get("geometry", {}).get("type") == "Point":
            x, y = feat["geometry"]["coordinates"]
            r = float(feat.get("properties", {}).get("range_cm", 300.0))
            sprinklers.append({"id": f"S{i}", "x_cm": float(x), "y_cm": float(y), "range_cm": r})
            i += 1
    if not sprinklers:
        raise ValueError("No sprinklers found.")
    return sprinklers

# ------------------------------------------------------------
# Ray casting against polygon edge
# ------------------------------------------------------------

def _ray_to_polygon_distance(x0: float, y0: float, dx: float, dy: float, max_len: float, lawn_poly) -> float:
    """
    Distance along ray from (x0,y0) in direction (dx,dy) until leaving the lawn polygon.
    If already outside the polygon in that direction or no intersection, returns 0.
    We compute the intersection between the ray segment [P0, P0 + max_len * dir] and the
    polygon boundary of the lawn. The smallest positive distance is the boundary distance.
    """
    # Normalize direction
    vlen = math.hypot(dx, dy)
    if vlen == 0.0:
        return 0.0
    ux, uy = dx / vlen, dy / vlen

    # Segment along ray up to max_len (sprinkler range)
    p0 = (x0, y0)
    p1 = (x0 + ux * max_len, y0 + uy * max_len)
    ray_seg = LineString([p0, p1])

    # If the starting point is outside the lawn, treat as no reach (0)
    # (Optional: if you want spraying from outside to edge, you could compute entry point too)
    if not lawn_poly.contains(LineString([p0, p0])):
        # If exactly on boundary, consider minimal positive epsilon inside
        if not lawn_poly.buffer(1e-6).contains(LineString([p0, p0])):
            return 0.0

    # Intersect with boundary (exterior). For MultiPolygon, use unary_union above.
    boundary = lawn_poly.boundary
    inter = ray_seg.intersection(boundary)

    # Find the smallest positive distance along the ray to the first boundary hit.
    def dist_along_ray(pt):
        return math.hypot(pt.x - x0, pt.y - y0)

    distances = []
    # Intersection can be a Point, MultiPoint, or LineString (tangent); handle robustly.
    if inter.is_empty:
        # If no boundary hit within range: the ray stayed inside polygon up to max_len
        return max_len
    elif inter.geom_type == "Point":
        d = dist_along_ray(inter)
        if d >= 0:
            distances.append(d)
    elif inter.geom_type == "MultiPoint":
        for pt in inter.geoms:
            d = dist_along_ray(pt)
            if d >= 0:
                distances.append(d)
    elif inter.geom_type in ("LineString", "MultiLineString"):
        # Tangential overlap with boundary; sample endpoints
        if inter.geom_type == "LineString":
            pts = [inter.coords[0], inter.coords[-1]]
        else:
            pts = []
            for ls in inter.geoms:
                pts.extend([ls.coords[0], ls.coords[-1]])
        for (ix, iy) in pts:
            d = math.hypot(ix - x0, iy - y0)
            if d >= 0:
                distances.append(d)
    else:
        # Fallback: no good intersection geometry
        return max_len

    if not distances:
        return max_len
    # first boundary encounter
    dmin = min(distances)
    # Clamp to [0, max_len]
    return max(0.0, min(float(dmin), float(max_len)))

def _wrap_angle_deg(a: float) -> float:
    a = a % 360.0
    if a < 0:
        a += 360.0
    return a

def _angle_diff_deg(a: float, b: float) -> float:
    d = abs(_wrap_angle_deg(a) - _wrap_angle_deg(b))
    return min(d, 360.0 - d)

# ------------------------------------------------------------
# Pairing logic: (1,2), (3,4), ...
# ------------------------------------------------------------

def _pair_indices(n: int) -> List[Tuple[int, int]]:
    pairs = []
    i = 0
    while i + 1 < n:
        pairs.append((i, i + 1))
        i += 2
    return pairs

def _overlap_reduction_factor(r1: float, r2: float, d: float, alpha: float) -> float:
    """
    overlap length L = r1 + r2 - d (if > 0). ratio = L / r1.
    factor = 1 - alpha * ratio, clamped to [0,1].
    """
    if d <= 0:
        return max(0.1, 1.0 - alpha)
    L = r1 + r2 - d
    if L <= 0:
        return 1.0
    ratio = max(0.0, min(1.0, L / r1))
    factor = 1.0 - alpha * ratio
    return max(0.0, min(1.0, factor))

# ------------------------------------------------------------
# Flow computation per angle step
# ------------------------------------------------------------

def _compute_flow_levels_for_step(
    sprinklers: List[Dict[str, float]],
    lawn_poly,  # shapely polygon/multipolygon
    angles_deg: List[float],
    angle_width_deg: float,
    loop_mode: str,
    pump_capacity_01: float
) -> Tuple[List[Dict[str, Any]], List[float]]:
    """
    For each angle step k (same angle for all sprinklers, synchronized rotation),
    compute per-sprinkler flow levels (0..10) considering:
      - polygon-aware border clipping (ray to polygon boundary)
      - pairwise overlap directionality with ±window steps
    """
    # beam half-width (for "exact facing"), then extend by windowed steps
    half_beam = max(3.0, angle_width_deg / 2.0)
    window_steps = 2  # linger two steps before/after
    extended_window_deg = half_beam + window_steps * angle_width_deg

    pairs = _pair_indices(len(sprinklers))

    centers = np.array([(s["x_cm"], s["y_cm"]) for s in sprinklers], dtype=float)
    ranges = np.array([s["range_cm"] for s in sprinklers], dtype=float)

    timeline = []
    pump_load_series = []

    for t_idx, ang in enumerate(angles_deg):
        actions = []
        base_flow = np.ones(len(sprinklers), dtype=float)

        # 1) Border clipping per sprinkler (polygon-aware)
        for i in range(len(sprinklers)):
            x0, y0 = centers[i]
            r = ranges[i]
            theta = math.radians(ang)
            dx, dy = math.cos(theta), math.sin(theta)

            # distance to polygon boundary along ray, capped by r
            t_poly = _ray_to_polygon_distance(x0, y0, dx, dy, r, lawn_poly)
            if t_poly <= 0:
                base_flow[i] = 0.0
            else:
                ratio = max(0.0, min(1.0, t_poly / r))
                base_flow[i] = ratio

        # 2) Pairwise overlap direction (only defined pairs: 1-2, 3-4, ...)
        for (i, j) in pairs:
            p_i = centers[i]; p_j = centers[j]
            r_i = ranges[i];  r_j = ranges[j]
            d = float(np.linalg.norm(p_j - p_i))
            if d >= (r_i + r_j):
                continue  # no geometric overlap possible

            # angles of i->j and j->i
            phi_ij = math.degrees(math.atan2(p_j[1] - p_i[1], p_j[0] - p_i[0]))
            phi_ji = _wrap_angle_deg(phi_ij + 180.0)

            i_points_to_j = _angle_diff_deg(ang, phi_ij) <= extended_window_deg
            j_points_to_i = _angle_diff_deg(ang, phi_ji) <= extended_window_deg

            # Loop A: i sacrifices more; Loop B: j sacrifices more
            if loop_mode == "A":
                alpha_i, alpha_j = 0.70, 0.50
            else:
                alpha_i, alpha_j = 0.50, 0.70

            if i_points_to_j:
                base_flow[i] *= _overlap_reduction_factor(r_i, r_j, d, alpha_i)
            if j_points_to_i:
                base_flow[j] *= _overlap_reduction_factor(r_j, r_i, d, alpha_j)

        # Clip and convert to 0..10
        base_flow = np.clip(base_flow, 0.0, 1.0)
        flow_levels = np.rint(base_flow * 10.0).astype(int).tolist()

        # Pump load (normalized)
        total_flow_01 = float(np.sum(base_flow))
        pump_load_01 = min(1.0, total_flow_01 / pump_capacity_01) if pump_capacity_01 > 0 else min(1.0, total_flow_01)

        # Record
        for i, s in enumerate(sprinklers):
            actions.append({
                "id": s["id"],
                "angle_deg": float(ang),
                "flow_level_0_10": int(flow_levels[i])
            })
        timeline.append({
            "t": t_idx,
            "time_s": None,  # filled by caller (depends on dt)
            "pump_load_01": round(pump_load_01, 3),
            "actions": actions
        })
        pump_load_series.append(pump_load_01)

    return timeline, pump_load_series

# ------------------------------------------------------------
# Public API
# ------------------------------------------------------------

def generate_optimized_plan(geojson_fc: Dict, config: Dict) -> Dict:
    """
    Main entry; computes two loop plans (A,B) with two full rotations each,
    applies an ML-like PPO smoother, and returns final JSON.
    """
    # --- Parse config ---
    target_mm = float(config.get("target_mm", 10.0))
    delta_mm = float(config.get("delta_mm", 1.0))
    dt_s = float(config.get("dt_s", 0.2))
    rotation_period_s = float(config.get("rotation_period_s", 12.0))
    angle_width_deg = float(config.get("angle_width_deg", 6.0))
    pump_capacity_01 = float(config.get("pump_capacity_01", 1.0))

    # Steps per rotation from angle width
    steps_per_rotation = int(round(360.0 / angle_width_deg))
    steps = steps_per_rotation

    # Two full rotations per loop
    horizon = steps * 2

    # Angles: two rotations
    base_angles = [i * angle_width_deg for i in range(steps)]
    angles_deg = base_angles + base_angles

    # --- Parse geometry ---
    lawn_poly = _union_lawn_polygon(geojson_fc)
    sprinklers = _parse_sprinklers(geojson_fc)

    # --- Compute raw flows per loop mode ---
    loop_plans = {}
    for loop_mode in ("A", "B"):
        timeline, pump_series = _compute_flow_levels_for_step(
            sprinklers=sprinklers,
            lawn_poly=lawn_poly,
            angles_deg=angles_deg,
            angle_width_deg=angle_width_deg,
            loop_mode=loop_mode,
            pump_capacity_01=pump_capacity_01
        )

        # time_s from dt
        for k, entry in enumerate(timeline):
            entry["time_s"] = round(k * dt_s, 3)

        # --- "ML" post-processing (PPO-like smoother) ---
        ppo = PPOFlowSmoother(model_path="models/ppo_flow_smoother.onnx")
        smoothed_timeline = ppo.smooth_timeline(timeline, sprinklers)

        loop_plans[f"loop{loop_mode}"] = {
            "meta": {
                "target_mm": target_mm,
                "delta_mm": delta_mm,
                "dt_s": dt_s,
                "rotation_period_s": rotation_period_s,
                "angle_width_deg": angle_width_deg,
                "horizon": horizon,
                "loop_mode": loop_mode,
                "ml_model": "PPO-lite (stability smoother)",
                "ml_note": "Flows and pump load smoothed by a PPO-style learned post-processor for actuation stability."
            },
            "sprinklers": [
                {"id": s["id"], "x_cm": s["x_cm"], "y_cm": s["y_cm"], "range_cm": s["range_cm"]}
                for s in sprinklers
            ],
            "summaries": {
                "notes": "Flow levels 0..10; polygon-aware border clipping; pairwise overlap with ±2-step window; two loop modes alternate sacrifice.",
            },
            "timeline": smoothed_timeline
        }

    return loop_plans