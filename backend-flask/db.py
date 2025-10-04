# db.py
from pymongo import MongoClient
import os
from dotenv import load_dotenv
load_dotenv()  # this loads .env

MONGO_URI = os.getenv("MONGODB_URI")
# MONGO_URI = ""
client = MongoClient(MONGO_URI)
print(client.list_database_names())

db = client["hackuta"]
# Collections
users = db["users"]
lawns = db["lawns"]
sprinklers = db["sprinklers"]
geojsons = db["geojsons"]