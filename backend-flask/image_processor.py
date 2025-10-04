import cv2
import numpy as np
from shapely.geometry import Polygon, mapping, Point

def segment_lawn_and_sprinklers(image, lawn_width_cm, lawn_height_cm, sprinkler_range_cm):
    """
    Detects lawn (green) and sprinklers (blue) from the image.
    Returns a combined GeoJSON with polygons for lawn and points for sprinklers.
    """

    h, w, _ = image.shape

    # --- 1. Detect green lawn ---
    hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
    lower_green = np.array([35, 40, 40])   # allow light green
    upper_green = np.array([85, 255, 255]) # allow dark green
    mask_green = cv2.inRange(hsv, lower_green, upper_green)

    contours, _ = cv2.findContours(mask_green, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    lawn_features = []
    for cnt in contours:
        if cv2.contourArea(cnt) > 100:  # filter noise
            poly = Polygon(cnt.reshape(-1, 2))
            if poly.is_valid:
                # Scale pixel coords to cm
                scaled_coords = [
                    [
                        [
                            float(x) * lawn_width_cm / w,
                            float(y) * lawn_height_cm / h
                        ]
                        for x, y in poly.exterior.coords
                    ]
                ]
                lawn_features.append({
                    "type": "Feature",
                    "properties": {"name": "lawn", "area_px": cv2.contourArea(cnt)},
                    "geometry": {"type": "Polygon", "coordinates": scaled_coords}
                })

    # --- 2. Detect blue sprinklers ---
    lower_blue = np.array([100, 150, 0])
    upper_blue = np.array([140, 255, 255])
    mask_blue = cv2.inRange(hsv, lower_blue, upper_blue)

    circles = cv2.HoughCircles(
        mask_blue, cv2.HOUGH_GRADIENT, dp=1.2, minDist=20,
        param1=50, param2=15, minRadius=5, maxRadius=40
    )

    sprinkler_features = []
    if circles is not None:
        circles = np.round(circles[0, :]).astype("int")
        for (x, y, r) in circles:
            # Scale to cm
            real_x = float(x) * lawn_width_cm / w
            real_y = float(y) * lawn_height_cm / h
            sprinkler_features.append({
                "type": "Feature",
                "properties": {"name": "sprinkler", "range_cm": sprinkler_range_cm},
                "geometry": {"type": "Point", "coordinates": [real_x, real_y]}
            })

    # --- 3. Combine ---
    features = lawn_features + sprinkler_features
    return {"type": "FeatureCollection", "features": features}
