# Loopi Study — Frontend

React + Vite frontend for Loopi Study, a study companion app: subjects, planner, Pomodoro focus sessions, quizzes, flashcards, goals, study groups with video calls, and an AI assistant. It is the UI for the [loopistudy-backend](https://github.com/ngoczoro/loopistudy-backend) API.

## Tech Stack

- **React 19** + **Vite** (React Router v7)
- **Tailwind CSS** + **Radix UI** primitives (shadcn-style components in `src/components/`)
- **TanStack Query** for server data, **Zustand** for client state
- **Axios** with access/refresh token handling (`src/services/api.js`, `src/lib/authTokenRefresh.js`)
- **Socket.IO client** for realtime notifications and group chat
- **LiveKit client** for group video calls (Google Meet fallback)
- **Recharts**, **Framer Motion**, **react-pdf**, **Sonner**

## Roles & Routes

The app has two roles. Routes are declared in `src/App.jsx`; unauthenticated users only see the auth pages.

### User
| Route | Description |
|---|---|
| `/`, `/dashboard` | Today's tasks, weekly timeline, stats |
| `/subjects` | Subjects and their study materials |
| `/planner` | Weekly planner + AI study plan |
| `/pomodoro` | Focus timer and session history |
| `/progress` | Study analytics and achievements |
| `/notes` | Notes per subject |
| `/quiz` | AI-generated quizzes, attempts, review |
| `/flashcards` | Flashcard decks |
| `/flashcards/:deckId` | Deck detail |
| `/flashcards/:deckId/study` | Study mode |
| `/goals` | Study goals |
| `/groups` | Study groups |
| `/groups/:groupId` | Group chat, resources, tasks, video call |
| `/assistant/:conversationId?` | Ask AI (RAG over your documents) |
| `/notifications` | Notification feed |
| `/settings` | Profile and preferences |

### Admin
| Route | Description |
|---|---|
| `/admin` | Platform overview stats |
| `/admin/users` | User management, lock/unlock |
| `/admin/content` | Content moderation |
| `/admin/content/:id` | Content preview |
| `/admin/warnings` | Violations and warnings |
| `/admin/profile` | Admin profile |

### Auth
| Route | Description |
|---|---|
| `/login` | Email + password login |
| `/register` | New account registration |
| `/verify-otp` | Email OTP verification |

## Accounts

There are no hard-coded credentials in the frontend. Accounts come from the backend:

- **Admin**: created on first backend start from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in the backend `.env`.
- **Demo users**: run `npm run db:seed:demo` in the backend; it prints the demo emails and password.

## Project Structure

```
src/
├── pages/
│   ├── auth/            # Login / Register / OTP
│   ├── user/            # User pages (Dashboard, Planner, Quiz, Groups, ...)
│   └── admin/           # Admin pages
├── components/          # Layouts, sidebar, topbar, shared UI (button, select, ...)
│   ├── ai/ ai-plan/ assistant/ flashcards/ focus/ groups/ video-call/ admin/
├── services/            # One API client per backend module (axios)
├── hooks/               # useAuth, useSocket, React Query hooks
├── lib/                 # Auth store, token refresh, socket, helpers
├── contexts/            # FocusSessionContext
├── mocks/               # Mock data used when VITE_USE_MOCKS=true
├── App.jsx              # Route table + role guard
└── index.css            # Design tokens (CSS custom properties)
docs/                    # API contracts (assistant, groups)
```

## Getting Started

The backend must be running on `http://localhost:5000` (see the backend README).

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). You will be redirected to `/login`.

### Environment

| Variable | Description |
|---|---|
| `VITE_API_BASE_URL` | Backend API, e.g. `http://localhost:5000/api/v1` |
| `VITE_SOCKET_URL` | Socket.IO server (defaults to the API origin) |
| `VITE_USE_MOCKS` | `true` = modules without a backend yet use `src/mocks/` |

### Scripts

```bash
npm run dev          # Vite dev server
npm run dev:tunnel   # Port 5174, proxies /api, /socket.io, /media to the backend (for a Cloudflare tunnel, e.g. testing calls on a phone)
npm run build        # Production build into dist/
npm run preview      # Serve the build
npm run lint         # ESLint
```

## Deployment

Deployed on **Vercel** (`vercel.json`): Vite build to `dist/`, SPA rewrite to `index.html`, long-term cache for `/assets/*`. Set `VITE_API_BASE_URL` and `VITE_SOCKET_URL` in the Vercel project settings.

## Design Tokens

Colors and radius are HSL CSS custom properties in `src/index.css`, mapped to Tailwind in `tailwind.config.js`. Changing `--brand-h` re-tints the whole theme. Key tokens:

```css
--brand-h            /* brand hue, drives most colors */
--primary            /* brand accent */
--background         /* page background */
--card               /* card background */
--foreground         /* primary text */
--muted-foreground   /* secondary text */
--border             /* dividers */
--radius             /* base corner radius */
--sidebar-*          /* sidebar palette */
```
