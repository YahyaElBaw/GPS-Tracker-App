# 🚗 AutoTrack Live - Car Rental GPS Tracking Web App

A full-stack **LIVE-ONLY** GPS tracking web application for a car rental business.
- **No database required.**
- **No position history stored.**
- Real-time current position of each car computed dynamically on read.

---

## 🏗️ Architecture & Tech Stack

- **Backend**: NestJS (TypeScript), Socket.IO, JWT, Swagger, Axios.
- **Frontend**: Vue 3 + Vite + TypeScript, Pinia, Vue Router, Tailwind CSS, Leaflet (OpenStreetMap).
- **Position Store**: Provider pattern (`PositionStore` interface) with default `InMemoryPositionStore` (`Map<carId, Position>`).
- **Telemetry Ingestion**: `POST /positions` with `x-device-token` header validation and device-to-car mapping.
- **Role Scoping**:
  - `admin`: Sees all fleet vehicles and joins the `fleet` room.
  - `agent`: Sees assigned branch vehicles and joins `car:{carId}` rooms.
  - `customer`: Sees only the car actively on rental/contract.
- **Simulator**: Node.js script moving 5 vehicles along realistic city routes every 3 seconds.

---

## 🚀 Quick Start (Running Locally)

You can run the app in 3 terminal windows:

### Terminal 1: Start Backend (Port 4000)
```bash
cd gps-tracker/backend
npm run start:dev
```
- API Server: `http://localhost:4000`
- Swagger Docs: `http://localhost:4000/docs`
- Health Check: `http://localhost:4000/health`

### Terminal 2: Start Frontend (Port 3000)
```bash
cd gps-tracker/frontend
npm run dev
```
- Open `http://localhost:3000` in your browser.

### Terminal 3: Start 5-Vehicle Simulator
```bash
cd gps-tracker/simulator
npm start
```
Vehicles will immediately begin driving on the map, updating positions, headings, and speeds every 3 seconds.

---

## 🐳 Quick Start (Running with Docker Compose)

To start Backend, Frontend, and Simulator together in Docker:

```bash
cd gps-tracker
docker compose up --build
```

- Web UI: `http://localhost:3000`
- API / Swagger: `http://localhost:4000/docs`

---

## 🔑 Demo Credentials (Quick-Fill Available on Login Page)

| Role | Email / CIN | Password / PIN | Scope |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@rentcar.com` | `password123` | Full Fleet Visibility (all 5 cars) |
| **Agent** | `agent@rentcar.com` | `password123` | Assigned Cars (`car-001`, `car-002`, `car-003`) |
| **Customer** | `customer@rentcar.com` | `password123` | 1 Rented Car (`car-001`) |

---

## 🔌 How to Plug in Your Real Rental API

All external rental app field mappings are centralized in a **single file**:
`gps-tracker/backend/src/rental-api/rental-api.adapter.ts`

### 1. Configure Environment Variables
In `gps-tracker/backend/.env`:
```env
RENTAL_API_URL=https://api.yourrentalcompany.com
RENTAL_API_KEY=your_bearer_or_api_key_here
```

### 2. Adjust JSON Field Mappings
Open [rental-api.adapter.ts](backend/src/rental-api/rental-api.adapter.ts):
```typescript
mapUser(raw: any): RentalUser {
  return {
    id: raw.id || raw._id,
    email: raw.email || raw.cin,
    fullName: raw.name || `${raw.firstName} ${raw.lastName}`,
    role: mapRole(raw.role),
    assignedCarIds: raw.assignedCarIds,
    activeRentedCarId: raw.activeContract?.carId,
  };
}

mapCar(raw: any): RentalCar {
  return {
    id: raw.id || raw._id,
    plate: raw.matricule || raw.plate,
    brand: raw.marque || raw.brand,
    model: raw.modele || raw.model,
    trackerId: raw.gpsDeviceId || raw.imei, // maps to deviceId from GPS tracker
    ...
  };
}
```

If your rental API goes down temporarily, the backend serves the cached car list and displays a warning without crashing.

---

## 🛠️ How to Upgrade (Production Roadmap)

This project was built from day one with swappable interfaces to allow frictionless future upgrades:

1. **Redis for Current Positions**:
   - Create `RedisPositionStore implements PositionStore`.
   - Update `positions.module.ts`:
     ```typescript
     { provide: POSITION_STORE, useClass: RedisPositionStore }
     ```
   - Zero changes required to controllers, gateway, or business services.

2. **Historical Positions & Trip Replay**:
   - In `ingestion.service.ts`, append each valid position to a timeseries table (TimescaleDB, ClickHouse, PostgreSQL `gps_history`, or MongoDB collection).
   - Add endpoint `GET /cars/:id/history?from=...&to=...`.

3. **Geofencing & Alerts**:
   - In `ingestion.service.ts`, evaluate point-in-polygon checks against agency/city boundary polygons.
   - Emit Socket.IO alerts (`alert:speeding`, `alert:geofence_exit`, `alert:disconnection`).
