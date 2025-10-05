# db.py
from pymongo import MongoClient
import os
from dotenv import load_dotenv
load_dotenv()

MONGO_URI = os.getenv("MONGODB_URI")
client = MongoClient(MONGO_URI)
db = client["hackuta"]

# Collections
users = db["users"]
lawns = db["lawns"]
sprinklers = db["sprinklers"]
geojsons = db["geojsons"]
plans = db["plans"]  # ✅ NEW: to store optimized plans