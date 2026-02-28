# Smart Freight Management SaaS

This repository now includes:
- Authentication (`register`, `login`)
- Shipment CRUD (`create`, `list`, `get`, `update`, `delete`)
- Live truck tracking APIs
- Route optimization API via Google Directions
- Proof of delivery upload flow (image + geotag + timestamp)
- React frontend dashboard with Google Maps

## Current Structure

```text
backend/
  src/
    app.js
    server.js
    config/db.js
    models/
    controllers/
    routes/
    middleware/
    utils/
frontend/
  src/
    App.jsx
    api.js
    main.jsx
    styles.css
docs/
```

## Step 1: Run Backend

1. Install Node.js 20+ and MongoDB locally.
2. Copy `backend/.env.example` to `backend/.env`.
3. Install dependencies and run:

```bash
cd backend
npm install
npm run dev
```

Health check:

```bash
GET http://localhost:5000/api/health
```

## API Endpoints

### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`

### Shipments (Bearer token required)
- `POST /api/shipments`
- `GET /api/shipments`
- `GET /api/shipments/:id`
- `PUT /api/shipments/:id`
- `DELETE /api/shipments/:id`
- `POST /api/shipments/:id/optimize-route`
- `POST /api/shipments/:id/track-location`
- `POST /api/shipments/:id/proof-of-delivery` (multipart form-data)
- `GET /api/shipments/:id/proof-of-delivery`

## Example Payloads

Register:

```json
{
  "name": "Admin User",
  "email": "admin@example.com",
  "password": "pass1234",
  "role": "admin"
}
```

Create shipment:

```json
{
  "source": "Mumbai",
  "destination": "Pune",
  "weightKg": 1200,
  "price": 25000,
  "assignedDriverName": "Ravi Kumar",
  "status": "pending"
}
```

## Step 2: Run Frontend

1. Open a new terminal window.
2. Copy `frontend/.env.example` to `frontend/.env` (optional if backend is on localhost:5000).
3. Install dependencies and run:

```bash
cd frontend
npm install
npm run dev
```

Open:

```bash
http://localhost:5173
```

## Current UI Features

- Register/Login screen
- Create shipment form
- Shipment list table
- Live tracking map (Google Maps)
- Route optimization action and route polyline view
- Proof of delivery upload with geolocation + timestamp
- Basic dashboard metrics:
  - Total shipments
  - Delayed shipments
  - Profit (sum of shipment price)

## Required Environment Variables

Backend (`backend/.env`):

```env
PORT=5000
MONGODB_URI=your-mongodb-connection
JWT_SECRET=your-secret
GOOGLE_MAPS_API_KEY=your-google-maps-api-key
```

Frontend (`frontend/.env`):

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_GOOGLE_MAPS_API_KEY=your-google-maps-api-key
```
