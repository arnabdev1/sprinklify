import cv2
import numpy as np

# Create a blank green rectangle (like a lawn)
img = np.zeros((300, 500, 3), dtype=np.uint8)
img[:] = (0, 200, 0)  # green lawn

# Draw a gray walkway
cv2.rectangle(img, (200, 0), (300, 300), (200, 200, 200), -1)

# Draw a blue circle (sprinkler) in the lawn
cv2.circle(img, (100, 150), 20, (255, 0, 0), -1)
cv2.circle(img, (400, 150), 20, (255, 0, 0), -1)

# Save the image
cv2.imwrite("test_lawn.jpg", img)

print("✅ test_lawn.jpg generated successfully!")
