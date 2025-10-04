import cv2
import numpy as np

# ----------------------------
# CONFIG
# ----------------------------
LAWN_WIDTH_CM = 1000   # 10 m lawn width
LAWN_HEIGHT_CM = 400   # 4 m lawn height
SPRINKLER_RADIUS_CM = 400  # 4 m radius
SPRINKLER1_X = 250     # 2.5 m from left
SPRINKLER2_X = 750     # 7.5 m from left
SPRINKLER_Y = 200      # middle vertically (half of 400)

# Image scale: 1 px = 1 cm (so lawn is 1000x400 px)
width_px = LAWN_WIDTH_CM
height_px = LAWN_HEIGHT_CM

# ----------------------------
# Create Lawn Background
# ----------------------------
img = np.zeros((height_px, width_px, 3), dtype=np.uint8)
img[:] = (0, 200, 0)  # uniform green lawn, no walkways

# ----------------------------
# Draw Sprinklers (Blue Circles)
# ----------------------------
cv2.circle(img, (SPRINKLER1_X, SPRINKLER_Y), 10, (255, 0, 0), -1)  # sprinkler 1
cv2.circle(img, (SPRINKLER2_X, SPRINKLER_Y), 10, (255, 0, 0), -1)  # sprinkler 2

# Draw their range (semi-transparent blue circles)
overlay = img.copy()
cv2.circle(overlay, (SPRINKLER1_X, SPRINKLER_Y), SPRINKLER_RADIUS_CM, (255, 0, 0), -1)
cv2.circle(overlay, (SPRINKLER2_X, SPRINKLER_Y), SPRINKLER_RADIUS_CM, (255, 0, 0), -1)
img = cv2.addWeighted(overlay, 0.2, img, 0.8, 0)

# ----------------------------
# Save Image
# ----------------------------
cv2.imwrite("test_lawn_2.jpg", img)
print("✅ overlap_test_lawn.jpg generated successfully!")