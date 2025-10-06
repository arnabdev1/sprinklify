## 🛠️ Project Setup & Run Guide

Follow the steps below to run the project locally:

---
Add gemini api key to:
backend-spring/src/main/resourcs/application.properties

### ▶️ Frontend (React)

```bash
# Navigate to the frontend directory
cd frontend
# Install dependencies
npm install
# Run the development server
npm run dev
```

### ▶️ Backend (Flask)

```bash
# Navigate to the backend directory
cd backend-flask
# Run the development server
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python3 app.py
```