# GórkaGuesser

A GeoGuesser-style game for a Polish school. View 360° panoramas of the school building and guess where you are on the floor plan.

## Features

- **Solo mode** — 5 rounds, full spherical panorama, click on floor plan to guess
- **Versus mode** — real-time multiplayer with room codes and in-room chat
- **Economy** — coins, gems, XP, leveling, shop, and claimable level rewards
- **Leaderboard** — sortable by level, total score, coins, or games played
- **Admin panel** — upload panoramas with interactive coordinate picker
- **Server-authoritative scoring** — scores computed server-side; coordinates never exposed to client

---

## Tech Stack

| Concern | Technology |
|---------|-----------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript 5 strict |
| Styling | Tailwind CSS v4 + shadcn/ui |
| ORM | Prisma 7 + SQLite |
| Auth | NextAuth v5 (credentials, HTTP-only cookies) |
| Panorama | @photo-sphere-viewer/core v5 |
| Real-time | Socket.io v4 |
| Validation | Zod v4 |
| State | Zustand |

---

## Getting Started

### Prerequisites

- Node.js 20.19+
- npm 10+
- PostgreSQL 14+

### Installation

```bash
cd gorkaguesser-recoded
npm install
```

### Environment

Copy `.env.example` to `.env.local` and fill it in. It lists every variable the
code reads and marks which ones are optional. The minimum for local development:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/gorkaguesser"
AUTH_SECRET="<openssl rand -base64 48>"
NEXTAUTH_URL="http://localhost:3000"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

Generate a secret:
```bash
openssl rand -base64 48
```

#### GorkaAPI login (optional)

Signing in with a school GorkaAPI account is configured entirely through the
environment. Leave these unset and the feature is simply off: no button on
`/login`, no section in the profile, and `/api/auth/gorkaapi/*` answers as
disabled. Accounts already linked keep their link and can still unlink it.

```env
GORKAAPI_ISSUER="https://gorkaapi.pl"
GORKAAPI_CLIENT_ID="<client id issued by GorkaAPI>"
GORKAAPI_CLIENT_SECRET="<client secret issued by GorkaAPI>"
# Optional. Defaults to ${SITE_URL}/api/auth/gorkaapi/callback.
GORKAAPI_REDIRECT_URI="http://localhost:3000/api/auth/gorkaapi/callback"
```

`GORKAAPI_ISSUER` is the provider's origin with no trailing slash, and in
production that is `https://gorkaapi.pl`. It has to match GorkaAPI's own
`ISSUER_URL` byte for byte: the callback compares it against the `iss` the
provider returns, so a different spelling of the same server is rejected rather
than tolerated. `GORKAAPI_REDIRECT_URI` only
needs setting when the value registered with GorkaAPI differs from the default,
which it does whenever `NEXT_PUBLIC_SITE_URL` does not name the origin the
browser actually reaches.

On a desktop the flow runs in a popup and reports back to the page that opened
it. On a phone it takes over the tab instead: `window.open` there makes a tab,
not a window, and the tab left behind is frozen or discarded before the verdict
reaches it, so the flow comes back through a redirect and the page it lands on
is the one the player was going to anyway. Both paths end on `/gorkaapi/done`,
which is also where a blocked popup lands.

The "are you sure" step belongs to GorkaAPI, not to this app. It names the app
asking and the account it would use, and nothing is handed over until the player
presses the button on that page, so there is deliberately no confirmation of our
own in front of it.

Register the client on the GorkaAPI side with both callbacks, so one row serves
development and production:

```bash
tsx scripts/seed-test-client.ts gorkaguesser "Górka Guesser" \
  http://localhost:3000/api/auth/gorkaapi/callback \
  https://gorkaguesser.pl/api/auth/gorkaapi/callback
```

**The button is missing and there is no section in the profile.** That is what
an unconfigured deploy looks like, and it is deliberate, but it means a
half-finished setup is silent. The three variables above have to be present in
the environment the server actually runs with, not only in the build. Ask the
running app rather than guessing:

```bash
curl -si "https://gorkaguesser.pl/api/auth/gorkaapi/start?intent=login&run=probe0001&returnTo=%2F&display=popup" | grep -i location
```

A `location` carrying `code=disabled` means the variables are not reaching the
server. A `location` pointing at `GORKAAPI_ISSUER`'s `/authorize` means the
feature is on, and anything still wrong is further down the flow. The probe
needs no session, so it works from anywhere.

### Database Setup

```bash
# Apply migrations (hand-written SQL; never use `prisma migrate dev`, see AGENTS.md)
npx prisma migrate deploy

# Seed initial data (admin user + shop items + battle pass + quests)
npm run db:seed
```

There is no default admin password. Set `SEED_ADMIN_PASSWORD` before seeding,
or the seed generates a random password and prints it once. Re-running the seed
never resets the password of an existing `admin` account. In production
(`NODE_ENV=production`) the admin account is only created when
`SEED_ADMIN_PASSWORD` is set.

### Development

```bash
npm run dev
```

Starts the custom server (Next.js + Socket.io) on `http://localhost:3000`.

### Production Build

```bash
npm run build
npm start
```

---

## Project Structure

```
gorkaguesser_recoded/
├── server.ts                  # Custom HTTP server (Next.js + Socket.io)
├── proxy.ts                   # Route protection (Next.js 16 middleware)
├── prisma/
│   ├── schema.prisma          # Database schema
│   ├── seed.ts                # Initial data
│   └── gorkaguesser.db        # SQLite database (gitignored)
├── app/
│   ├── (auth)/                # Login, Register
│   ├── (app)/                 # Protected app routes
│   │   ├── home/
│   │   ├── game/
│   │   ├── versus/
│   │   ├── leaderboard/
│   │   ├── profile/
│   │   ├── shop/
│   │   ├── level-rewards/
│   │   └── admin/
│   └── api/                   # Route handlers
├── features/
│   └── game/                  # PanoramaViewer, FloorPlanMap, game store
├── lib/
│   ├── prisma.ts              # Singleton Prisma client
│   ├── auth.ts                # NextAuth config
│   ├── socket.ts              # Socket.io server setup
│   ├── scoreUtils.ts          # Server-side score calculation
│   ├── levelUtils.ts          # XP/level formulas
│   └── constants.ts           # Game configuration
└── public/
    ├── panoramas/             # 360° panorama images
    └── maps/                  # Floor plan PNGs (floor_1.png through floor_4.png)
```

---

## Adding Panoramas

1. Go to `/admin` (requires admin account)
2. Click **Dodaj panoramę** tab
3. Upload a 360° equirectangular image
4. Click on the floor plan image to set the panorama's correct location
5. Enter name, floor (1–4), and submit

---

## Adding Floor Plans

Place floor plan images at `public/maps/floor_N.png` where `N` is 1–4. The game UI automatically shows or hides floor tabs based on whether the image loads successfully.

---

## Score Formula

```
if guessed_floor ≠ correct_floor → score = 0 (wrong floor)
else:
  distance = √((guessX - correctX)² + (guessY - correctY)²)  [pixels]
  accuracy = max(0, 1 - distance / 500)
  score = round(accuracy × 500)  [0–500 per round]
```

Max score per game (5 rounds): **2,500 points**

---

## Versus Mode

1. One player creates a room, shares the 6-character code
2. All players join and click **Jestem gotowy**
3. Game starts when all players (≥2) are ready
4. Each player guesses independently; results shown after everyone guesses or 60s timeout
5. Round results show all players' scores; next round starts automatically after 5s
6. Final results after 5 rounds

---

## Security Notes

- Scores are **never** accepted from the client
- Panorama coordinates are **never** sent to the client until after the guess is submitted
- All API routes validate input with Zod before touching the database
- Admin routes require `session.user.isAdmin === true` verified server-side
- Session stored in HTTP-only cookies

---

## Migration from Classic

See [MIGRATION.md](MIGRATION.md) for instructions on migrating data from the original Express.js version.
