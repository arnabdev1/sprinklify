import cv2
import json
import numpy as np
from shapely.geometry import shape

# Load GeoJSON (already in variable)
geojson ={
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": { "name": "lawn" },
      "geometry": {
        "type": "Polygon",
        "coordinates": [[
          [200, 200],
          [1200, 200],
          [1200, 800],
          [400, 800],
          [400, 1400],
          [200, 1400],
          [200, 200]
        ]]
      }
    },
    {
      "type": "Feature",
      "properties": { "name": "sprinkler", "range_cm": 200 },
      "geometry": { "type": "Point", "coordinates": [1100, 300] }
    },
    {
      "type": "Feature",
      "properties": { "name": "sprinkler", "range_cm": 200 },
      "geometry": { "type": "Point", "coordinates": [1100, 600] }
    },
    {
      "type": "Feature",
      "properties": { "name": "sprinkler", "range_cm": 200 },
      "geometry": { "type": "Point", "coordinates": [700, 300] }
    },
    {
      "type": "Feature",
      "properties": { "name": "sprinkler", "range_cm": 200 },
      "geometry": { "type": "Point", "coordinates": [700, 600] }
    },
    {
      "type": "Feature",
      "properties": { "name": "sprinkler", "range_cm": 200 },
      "geometry": { "type": "Point", "coordinates": [300, 300] }
    },
    {
      "type": "Feature",
      "properties": { "name": "sprinkler", "range_cm": 200 },
      "geometry": { "type": "Point", "coordinates": [300, 600] }
    },
    {
      "type": "Feature",
      "properties": { "name": "sprinkler", "range_cm": 200 },
      "geometry": { "type": "Point", "coordinates": [300, 1150] }
    }
  ]
}
# ✅ Access features correctly
features = geojson["features"]

# Canvas size — make sure it's large enough to fit max coords (y=900 here)
img_height = 1600
img_width = 1400
img = np.ones((img_height, img_width, 3), dtype=np.uint8) * 255

for feature in features:
    geom = shape(feature["geometry"])
    props = feature["properties"]

    if geom.geom_type == "Polygon":
        coords = np.array(geom.exterior.coords, dtype=np.int32)
        cv2.polylines(img, [coords], isClosed=True, color=(0, 255, 0), thickness=2)
        cv2.fillPoly(img, [coords], color=(0, 200, 0))  # fill lawn green

    elif geom.geom_type == "Point":
        x, y = map(int, geom.coords[0])
        range_cm = int(props.get("range_cm", 0))

        # Draw sprinkler dot
        cv2.circle(img, (x, y), 5, (255, 0, 0), -1)

        # Draw sprinkler range circle
        if range_cm > 0:
            cv2.circle(img, (x, y), range_cm, (255, 200, 200), 1, lineType=cv2.LINE_AA)

cv2.imwrite("visualized.png", img)
print("✅ Saved visualization as visualized.png")