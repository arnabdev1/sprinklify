# drone_ml/polygonizer.py
import cv2
import numpy as np
import json
from shapely.geometry import Polygon, mapping

def aggregate_masks(masks):
    """Combine masks using logical OR."""
    agg = np.zeros_like(masks[0])
    for m in masks:
        agg = cv2.bitwise_or(agg, m)
    return agg

def mask_to_polygon(mask):
    """Convert binary mask to simplified polygon."""
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return None
    largest = max(contours, key=cv2.contourArea)
    epsilon = 0.01 * cv2.arcLength(largest, True)
    approx = cv2.approxPolyDP(largest, epsilon, True)
    coords = [(int(x), int(y)) for [[x, y]] in approx]
    return coords

def polygon_to_geojson(coords):
    """Wrap polygon coords into GeoJSON FeatureCollection."""
    polygon = Polygon(coords)
    geojson = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {"source": "drone"},
                "geometry": mapping(polygon)
            }
        ]
    }
    return geojson