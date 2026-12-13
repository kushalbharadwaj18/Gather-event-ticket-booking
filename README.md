# Gather — Event Ticket Booking

Gather is a responsive event-discovery and ticket-booking SPA backed by an Express REST API and MongoDB. Users can register, search upcoming events, reserve tickets, review bookings, and cancel eligible bookings. Admin access supports event management and inventory updates.

## Stack

- **API:** Node.js, Express 5, Mongoose, JWT, bcrypt
- **Database:** MongoDB
- **Client:** React 19, Vite, Tailwind CSS 4, custom responsive CSS
- **Tests:** Node's built-in test runner

## Features

- Email/password registration and login with signed bearer tokens.
- Upcoming event list with name/venue search and category, date, and price filters.
- Admin-only create, update, delete, and seat-add operations.
- Atomic seat reservation; invalid counts, sold-out events, and started events are rejected.
- Booking records retain the charged total, ticket count, owner, event, status, and timestamps.
- Booking owners can cancel before an event starts; seats are returned and repeat cancellation is rejected.
- Unique event codes are enforced by MongoDB and duplicate-key errors are returned as `409 Conflict`.

## Run locally

### Requirements

- Node.js 20.19+ and npm
- MongoDB (local or hosted)

### Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Set `MONGODB_URI` and a long random `JWT_SECRET` in `backend/.env`. Optionally set `ADMIN_EMAIL` and `ADMIN_PASSWORD`; on startup, the API creates that account as an admin if it does not exist. Do not use the example credentials outside local development.

Start the API:

```powershell
npm run dev
```

The API listens on `http://localhost:4000` by default. `GET /api/health` is available without authentication.

### Frontend

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Vite prints the local URL (normally `http://localhost:5173`). The client calls `http://localhost:4000` by default. Set `VITE_API_URL` in `frontend/.env.local` to override it. The API's `CLIENT_ORIGIN` may be set to a comma-separated list of allowed origins; it defaults to permissive CORS for local development.

### API overview

All event and booking endpoints below require `Authorization: Bearer <token>` unless stated otherwise. Event reads are authenticated; event mutations and adding seats require an admin token.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Create a user and return a token |
| `POST` | `/api/auth/login` | Public | Authenticate and return a token |
| `GET` | `/api/health` | Public | Health check |
| `GET` | `/api/events` | User | List upcoming events; accepts `q`, `category`, `from`, `to`, `minPrice`, `maxPrice` |
| `GET` | `/api/events/search` | User | Search/filter upcoming events using the same query parameters |
| `POST` | `/api/events` | Admin | Create an event |
| `PUT` | `/api/events/:id` | Admin | Update an event |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/add-seats` | Admin | Add `{ "seats": 50 }` seats |
| `POST` | `/api/events/:id/book` | User | Reserve `{ "tickets": 2 }` tickets |
| `GET` | `/api/bookings/me` | User | List the current user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Owner | Cancel a booking before the event starts |

Supported event categories are `concert`, `conference`, `sports`, `theatre`, `festival`, and `other`. Event creation requires an `eventCode`, `name`, `venue`, `category`, `eventDate`, `ticketPrice`, and `seatsAvailable`.

## Tests and checks

From `backend/`:

```powershell
npm test
```

From `frontend/`:

```powershell
npm run lint
npm run build
```

### Test report

| Check | Result |
| --- | --- |
| Backend domain and registration tests | 7 passed, 0 failed |
| Frontend lint (`npm run lint`) | Passed |
| Frontend production build (`npm run build`) | Passed |
| MongoDB-backed API integration tests | Not configured; the current automated tests are isolated domain tests |

The backend tests cover registration normalization/validation, ticket count and inventory rules, event start-time rules, duplicate event codes, and cancellation eligibility.

## Screenshots

### Event discovery

![Gather event discovery page](screenshots/gather-event-discovery.png)

### Admin event creation

![Admin event creation form](screenshots/event-editor.png)

### Event listing and admin actions

![Event listing with admin controls](screenshots/event-list-admin.png)

### Booking tickets

![Ticket booking dialog](screenshots/booking-dialog.png)

### My tickets

![My tickets page](screenshots/my-tickets.png)

## My AI Usage

I used GitHub Copilot in VS Code as an AI coding assistant during this assessment. I asked it to inspect the starter implementation, add registration input validation with tests, improve the React loading behavior to satisfy the configured lint rules, and complete the responsive application styling and project documentation. I reviewed the generated changes and used the backend tests and frontend checks as feedback rather than treating generated code as automatically correct.

AI helped accelerate repetitive implementation and spot validation and lint issues. I remained responsible for checking the business rules, reading the changed code, and deciding which changes belonged in scope. For an interview, I can explain the validation logic, inventory updates, and how the implementation was verified.

The exported conversation history is included unedited at [`prompts/chat.json`](prompts/chat.json).

## Remaining submission items

- Initialize a fresh Git repository and create the requested incremental commits with the required AI co-author trailer. This workspace is not currently a Git repository.
- Prepare a public repository link or a verified Git bundle after committing the work.
- Add and run MongoDB-backed API integration tests for end-to-end coverage; the current automated tests are domain tests.
- Deployment is optional.
