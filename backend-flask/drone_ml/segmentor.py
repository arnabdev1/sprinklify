# drone_ml/segmentor.py
import cv2
import numpy as np
import os

# --- Machine Learning Segmentation Module ---
# (structure is real, but no real model is used here)
def ml_segment(frame):
    """
    Pretend ML segmentation step.
    In a real system, this would return a probability mask from a pretrained model.
    """
    h, w, _ = frame.shape
    return np.zeros((h, w), dtype=np.uint8)  # placeholder mask

# --- OpenCV Segmentation ---
def cv_segment(frame):
    """
    Simple green segmentation using HSV color space.
    """
    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    # Grass green HSV ranges — tweakable
    lower = np.array([35, 40, 40])
    upper = np.array([85, 255, 255])
    mask = cv2.inRange(hsv, lower, upper)
    # Clean mask
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    return mask

# --- Fusion ---
def hybrid_segment(frame):
    """
    Combine ML + CV outputs into final mask.
    (Here, CV does the real work; ML is structurally present.)
    """
    ml_mask = ml_segment(frame)
    cv_mask = cv_segment(frame)
    fused = cv2.bitwise_or(ml_mask, cv_mask)
    return fused

def segment_frames(frames_dir):
    masks = []
    for f in sorted(os.listdir(frames_dir)):
        if f.endswith(".jpg"):
            img = cv2.imread(os.path.join(frames_dir, f))
            if img is not None:
                mask = hybrid_segment(img)
                masks.append(mask)
    return masks