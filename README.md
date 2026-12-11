# SportsHub — Sports Management System

A modern, full-stack cricket league management platform: players, teams, player auctions, match
scores, live scoreboards, statistics and an admin control room.

The application is **fully working** — React frontend talking to an Express/MongoDB API over REST,
with Socket.IO pushing live match, auction and commentary updates to every connected client.

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite, React Router, Tailwind CSS, Recharts, lucide-react |
| Backend | Node.js, Express 4 |
| Database | MongoDB + Mongoose 8 |
| Real-time | Socket.IO 4 |
| Auth | JWT (jsonwebtoken) + bcryptjs password hashing |
| HTTP client | Axios |

---

## Project structure

```
sports management/
├── backend/
│   ├── server.js                 # HTTP server bootstrap (DB → seed → Socket.IO → listen)
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app.js                # Express app, CORS, route mounting, error handling
│       ├── realtime.js           # Socket.IO server + room helpers + event names
│       ├── seed.js               # Sample dataset generator (also runnable as a CLI)
│       ├── config/
│       │   ├── env.js            # Environment configuration
│       │   └── db.js             # Mongo connection + in-memory fallback
│       ├── middleware/
│       │   ├── auth.js           # protect / optionalAuth / requireRole / requireManager
│       │   └── errorHandler.js   # notFound + centralised error formatting
│       ├── utils/ApiError.js     # ApiError + asyncHandler
│       ├── models/               # User, Player, Team, Tournament, Match, Auction, Bid
│       └── routes/               # auth, players, teams, tournaments, matches, auctions, stats, dashboard
└── frontend/
    ├── index.html
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── .env.example
    └── src/
        ├── main.jsx              # Providers: Router → Toast → Auth
        ├── App.jsx               # All routes + RequireAuth guard
        ├── index.css             # Tailwind layers + design-system component classes
        ├── lib/                  # api.js (axios), socket.js, format.js, constants.js
        ├── hooks/useApi.js       # useApi + useDebounced data fetching helpers
        ├── context/              # AuthContext.jsx, ToastContext.jsx
        ├── components/
        │   ├── layout/Layout.jsx # Responsive sidebar + topbar shell
        │   └── ui/index.jsx      # Shared UI kit (panels, modals, tables, charts helpers…)
        └── pages/                # 14 route components
```

---

## Prerequisites

- **Node.js 18+** (developed and verified on Node 24)
- **npm 9+**
- A MongoDB instance — **optional**, see below

### About the database

`backend/src/config/db.js` tries to connect to `MONGO_URI` first. If that fails **and**
`USE_MEMORY_DB` is not `false`, it automatically boots an **in-memory MongoDB** via
`mongodb-memory-server`, so the whole platform runs out of the box with no database installation.
The in-memory instance is created from sample data on first boot and is discarded when the process
exits.

To use a persistent database, set `MONGO_URI` in `backend/.env` to a local instance
(`mongodb://127.0.0.1:27017/sports_management`) or a MongoDB Atlas connection string.

---

## Setup

### 1. Backend

```powershell
cd "c:\sports management\backend"
npm install
Copy-Item .env.example .env     # optional – defaults work as-is
npm run seed                    # optional – server auto-seeds an empty database on first start
npm run dev                     # nodemon, or: npm start
```

The API listens on **http://localhost:5000**.
Health check: `GET http://localhost:5000/api/health`.

### 2. Frontend

```powershell
cd "c:\sports management\frontend"
npm install
Copy-Item .env.example .env     # optional – defaults point at localhost:5000
npm run dev
```

Open **http://localhost:5173**.

Production build: `npm run build` then `npm run preview`.

---

## Demo credentials

Created by the seeder (configurable via `ADMIN_EMAIL` / `ADMIN_PASSWORD`).

| Role | Email | Password | Capabilities |
| --- | --- | --- | --- |
| Administrator | `admin@sports.io` | `admin123` | Everything, including deletes, user management and approvals |
| Team Manager | `manager@sports.io` | `manager123` | Create/update players, teams, matches, auctions; bid on players |
| Player | `player@sports.io` | `player123` | Read-only browsing and bidding |

The login page lists these credentials with one-click fill buttons.

---

## Seeded sample data

`npm run seed` (or the automatic first boot) creates a deterministic dataset:

- **3 users** — administrator, manager, player
- **10 teams** — cricket franchises (with coach, owner, city, budget, colours)
- **~50 players** — profiles with photos, positions, countries, base prices and full statistics;
  a mix of sold, available, unsold and pending-approval players
- **4 tournaments** — ongoing and upcoming cricket competitions
- **20 matches** — completed fixtures with scorecards and results, 2 live matches with running
  commentary, and upcoming fixtures
- **3 auctions** — one completed (with full bid history), one live (with a player on the block and an
  active bid), one scheduled
- Team standings (played / won / lost / drawn / points / NRR) computed from the completed matches

Use `npm run seed:reset` to wipe and rebuild all collections.

---

## Feature map

| Area | Route | Highlights |
| --- | --- | --- |
| Dashboard | `/` | Totals, live-auction strip, scoring-trend & squad-composition charts, recent results, upcoming fixtures, top players, standings, tournaments |
| Live Scores | `/live` | Live scoreboard cards, per-sport progress/overs remaining, commentary previews, Socket.IO auto-updates |
| Matches | `/matches` | Status tabs, filters, pagination, schedule/edit/delete matches, start & end match |
| Match Detail | `/matches/:id` | Full scorecard, cricket innings tables, live commentary feed, admin score & commentary editing |
| Players | `/players` | Profile-card grid, search + multi-filter, pagination, CRUD, approvals, team assignment |
| Player Profile | `/players/:id` | Hero profile, stat tiles, radar/donut/bar charts, performance history, admin editing |
| Teams | `/teams` | Team cards, purse progress, points table with rank highlighting, standings recalculation |
| Team Detail | `/teams/:id` | Hero with coach/captain/budget, W/L/D charts, roster management, match history |
| Auctions | `/auction` | Auction lobby, live status, create auction with participant & player pools |
| Auction Room | `/auction/:id` | Real-time bidding console, highest-bid tracking, purse board, live bid feed, sold/unsold/next-player controls |
| Statistics | `/statistics` | Metric switcher, leaderboards, team comparison, scoring trends |
| Admin Panel | `/admin` | Overview, player approvals, tournament management, users, reports — protected route |
| Login | `/login` | JWT sign-in, validation, session restore, demo credentials |

---

## API reference

Base URL: `http://localhost:5000/api`. All responses are JSON. Authenticated routes expect
`Authorization: Bearer <token>`.

### Auth — `/api/auth`
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/login` | public | Sign in, returns `{ token, user }` |
| GET | `/me` | auth | Current user |
| POST | `/register` | admin | Create a user |
| GET | `/users` | admin | List users |
| DELETE | `/users/:id` | admin | Delete a user |

### Players — `/api/players`
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/` | public | List with `search, sport, status, country, team, minPrice, maxPrice, page, limit, sort, order` |
| GET | `/meta/filters` | public | Distinct sports and countries |
| GET | `/top?limit=` | public | Top-rated players |
| GET | `/:id` | public | Player detail |
| GET | `/:id/history` | public | Performance history from completed matches |
| POST | `/` | manager/admin | Create player (auto `PL-####` id) |
| POST | `/register` | public | Self-registration → status `pending` |
| PUT | `/:id` | manager/admin | Update player |
| POST | `/:id/assign` | manager/admin | Assign player to a team |
| PATCH | `/:id/status` | manager/admin | `pending \| available \| sold \| unsold \| rejected` |
| DELETE | `/:id` | admin | Delete player |

### Teams — `/api/teams`
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/` | public | All teams with rosters and stats |
| GET | `/standings?sport=` | public | Points table sorted by points / NRR |
| GET | `/:id` | public | Team detail + match history |
| POST | `/` | manager/admin | Create team |
| PUT | `/:id` | manager/admin | Update team |
| POST | `/:id/players` | manager/admin | Add player to roster |
| DELETE | `/:id/players/:playerId` | manager/admin | Remove player from roster |
| POST | `/recalculate-stats` | manager/admin | Rebuild standings from completed matches |
| DELETE | `/:id` | admin | Delete team |

### Tournaments — `/api/tournaments`
`GET /` · `GET /:id` (public) · `POST /` · `PUT /:id` (manager/admin) · `DELETE /:id` (admin)

### Matches — `/api/matches`
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/` | public | Paginated list with `status, sport, tournament, team, page, limit` |
| GET | `/live` · `/upcoming` · `/recent` | public | Shortcut collections |
| GET | `/:id` | public | Match with commentary and innings |
| POST | `/` | manager/admin | Schedule a match |
| PUT | `/:id` | manager/admin | Edit match |
| PATCH | `/:id/score` | manager/admin | Update scores / live state / result → emits `match:update` |
| POST | `/:id/commentary` | manager/admin | Append commentary → emits `commentary:new` |
| POST | `/:id/start` · `/:id/end` | manager/admin | Change match status |
| DELETE | `/:id` | admin | Delete match |

### Auctions — `/api/auctions`
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/` · `/active` | public | Auction list / currently live auction |
| GET | `/:id` · `/:id/history` | public | Auction detail / bid + purchase history |
| POST | `/` | manager/admin | Create auction with participant and player pools |
| POST | `/:id/start` · `/pause` · `/next` | manager/admin | Control the auction flow |
| POST | `/:id/bid` | auth | Place a bid — validates increment, participation and purse |
| POST | `/:id/sold` | manager/admin | Assign player to the highest bidder and deduct the purse |
| POST | `/:id/unsold` | manager/admin | Mark the player unsold |
| POST | `/:id/end` | manager/admin | Close the auction |
| DELETE | `/:id` | admin | Delete auction |

### Stats & Dashboard
`GET /api/stats/overview` · `/stats/players?metric=&sport=&limit=` · `/stats/teams` · `/stats/scoring`
· `/stats/players/:id` · `/api/dashboard/summary` · `/api/dashboard/reports`

---

## Real-time events (Socket.IO)

Connect to `http://localhost:5000`. Optional room subscriptions:
`join:match <matchId>`, `join:auction <auctionId>`, `join:live`.

| Event | Payload | Emitted when |
| --- | --- | --- |
| `connected` | `{ id, at }` | Client connects |
| `match:update` | populated match | Score, status or result change |
| `match:created` | populated match | New match scheduled |
| `commentary:new` | `{ matchId, entry }` | Commentary line added |
| `auction:update` | populated auction | Start / pause / next / sold / end |
| `auction:bid` | `{ auction, bid }` | A bid is placed |
| `auction:sold` | `{ auction, player, team }` | Player sold |
| `player:update` / `team:update` | `{ action, ... }` | Player / team mutations |

The frontend consumes these through `useSocketEvent(event, handler, room)` in
`frontend/src/lib/socket.js`; the header shows a live connection indicator.

---

## Data models

- **User** — `name, email (unique), password (hashed, select:false), role [admin|manager|player], avatar, active, lastLoginAt`
- **Player** — `playerId (unique PL-####), name, age, photo, sport, position, country, previousTeam, basePrice, soldPrice, status [pending|available|sold|unsold|rejected], team→Team, isCaptain, jerseyNumber, bio, stats{matches,wins,losses,points,runs,wickets,goals,assists,rating}`
- **Team** — `name (unique), shortName, logo, sport, city, coach, owner, foundedYear, captain→Player, players→[Player], budget, purseRemaining, stats{played,won,lost,drawn,points,nrr}, color` + virtuals `playerCount`, `winRate`
- **Tournament** — `name, sport, organizer, format, venue, startDate, endDate, prizePool, status [upcoming|ongoing|completed], teams→[Team], description`
- **Match** — `matchCode (unique), title, sport, tournament→Tournament, teamA→Team, teamB→Team, venue, date, time, status [upcoming|live|completed|abandoned], scoreA/scoreB{runs,wickets,overs,goals,points,sets}, live{innings,progress,remaining,target,updatedAt}, innings[{label,team,runs,wickets,overs,batting[],bowling[]}], commentary[{over,minute,text,type,team,createdAt}], result{winner,margin,summary,manOfTheMatch}`
- **Auction** — `name, sport, tournament→Tournament, status [scheduled|live|paused|completed], participants→[Team], queue[{player,status,basePrice,soldPrice,soldTo,order}], currentPlayer→Player, currentBasePrice, currentBid, currentBidder→Team, bidIncrement, timerSeconds, startedAt, endedAt`
- **Bid** — `auction→Auction, player→Player, team→Team, amount, placedBy→User, type [bid|sold|unsold]`

---

## Business rules enforced by the API

- Bids must be at least `currentBid + bidIncrement` (or the base price for the first bid), must not
  exceed the bidding team's remaining purse, and the team must be an auction participant.
- Selling a player deducts the winning bid from the team purse, adds the player to the roster and
  records a `sold` bid entry — all server-side, so the frontend cannot bypass the rules.
- Leaving a player on the block and moving to the next one automatically marks the previous player
  `unsold`.
- Team standings are recomputed from completed matches (also exposed as an admin action).
- Passwords are hashed with bcrypt; every mutation is protected by JWT + role checks
  (`admin` for destructive operations, `admin | manager` for content management).

---

## npm scripts

**backend**

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start with nodemon (auto-reload) |
| `npm start` | Start the server |
| `npm run seed` | Seed sample data |
| `npm run seed:reset` | Wipe collections then seed |

**frontend**

| Script | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server on port 5173 |
| `npm run build` | Production bundle into `dist/` |
| `npm run preview` | Preview the production build |

---

## Troubleshooting

- **"Cannot reach the API server"** — the backend is not running or is on a different port. Start it
  with `npm run dev` in `backend/`, and check `VITE_API_URL` in `frontend/.env`.
- **CORS errors** — add your frontend origin to `CLIENT_ORIGIN` in `backend/.env`
  (comma separated) and restart the backend.
- **In-memory database resets on restart** — expected: set `MONGO_URI` to a real MongoDB instance for
  persistence, or set `USE_MEMORY_DB=false` to fail fast instead of falling back.
- **Player photos/logos** — sample data uses remote placeholder avatars. Teams without a logo render
  a coloured monogram badge instead, so the UI always looks complete.
