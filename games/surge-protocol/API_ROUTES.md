# Surge Protocol - API Reference

## Base URL
```
Production: https://surge-protocol.workers.dev
Development: http://localhost:8787
```

## Authentication
Most endpoints require JWT authentication. Include the token in the Authorization header:
```
Authorization: Bearer <access_token>
```

## Response Format
All responses follow a consistent format:

### Success Response
```json
{
  "success": true,
  "data": { ... },
  "timestamp": "2026-01-20T12:00:00.000Z"
}
```

### Error Response
```json
{
  "success": false,
  "errors": [
    {
      "code": "ERROR_CODE",
      "message": "Human-readable message",
      "field": "optional_field_name"
    }
  ],
  "timestamp": "2026-01-20T12:00:00.000Z"
}
```

---

## Health Check

### GET /health
Check API status.

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2026-01-20T12:00:00.000Z",
  "environment": "development"
}
```

---

## Authentication

### POST /api/auth/register
Create a new user account.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

**Response:** `201 Created`
```json
{
  "success": true,
  "data": {
    "user": { "id": "user_abc123", "email": "user@example.com" },
    "accessToken": "eyJ...",
    "refreshToken": "eyJ..."
  }
}
```

### POST /api/auth/login
Authenticate an existing user.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "user": { "id": "user_abc123", "email": "user@example.com" },
    "accessToken": "eyJ...",
    "refreshToken": "eyJ..."
  }
}
```

### POST /api/auth/refresh
Refresh an expired access token.

**Request Body:**
```json
{
  "refreshToken": "eyJ..."
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJ..."
  }
}
```

### POST /api/auth/logout
Invalidate current session.

**Headers:** `Authorization: Bearer <token>`

**Response:** `200 OK`
```json
{
  "success": true,
  "data": { "message": "Logged out successfully" }
}
```

### GET /api/auth/me
Get current user info.

**Headers:** `Authorization: Bearer <token>`

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "user": { "id": "user_abc123", "email": "user@example.com" },
    "characterId": "char_xyz789"
  }
}
```

---

## Characters

### POST /api/characters
Create a new character.

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "legalName": "John Doe",
  "streetName": "Ghost",
  "handle": "ghost_runner",
  "sex": "MALE",
  "age": 28,
  "attributes": {
    "STR": 10, "AGI": 12, "VIT": 10,
    "INT": 10, "PRC": 10, "CHA": 8,
    "WIL": 10, "VEL": 10
  }
}
```

**Response:** `201 Created`
```json
{
  "success": true,
  "data": {
    "character": {
      "id": "char_xyz789",
      "handle": "ghost_runner",
      "omnideliverId": "OD-A1B2C3D4"
    }
  }
}
```

### GET /api/characters
List all characters for current user.

**Headers:** `Authorization: Bearer <token>`

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "characters": [
      { "id": "char_xyz789", "handle": "ghost_runner", "current_tier": 1 }
    ],
    "count": 1
  }
}
```

### GET /api/characters/:id
Get character details.

**Headers:** `Authorization: Bearer <token>`

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "character": {
      "id": "char_xyz789",
      "handle": "ghost_runner",
      "carrier_rating": 75.5,
      "current_tier": 3,
      "current_xp": 450
    }
  }
}
```

### POST /api/characters/:id/select
Select a character for the current session.

**Headers:** `Authorization: Bearer <token>`

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJ...",
    "character": { "id": "char_xyz789" }
  }
}
```

### GET /api/characters/:id/stats
Get character statistics.

**Headers:** `Authorization: Bearer <token>`

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "attributes": { "STR": 10, "AGI": 12, ... },
    "skills": { "FIREARMS": 3, "STEALTH": 5, ... },
    "rating": {
      "current": 75.5,
      "tier": 3,
      "totalDeliveries": 42
    }
  }
}
```

### GET /api/characters/:id/inventory
Get character inventory.

**Headers:** `Authorization: Bearer <token>`

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "inventory": [
      {
        "id": "inv_123",
        "itemId": "item_pistol",
        "name": "Street Pistol",
        "quantity": 1,
        "isEquipped": true
      }
    ],
    "capacity": { "used": 5, "max": 20 }
  }
}
```

### GET /api/characters/:id/factions
Get character faction standings.

**Headers:** `Authorization: Bearer <token>`

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "factions": [
      {
        "factionId": "faction_chrome",
        "name": "Chrome Runners",
        "reputation": 45,
        "tier": "FRIENDLY",
        "isMember": true
      }
    ]
  }
}
```

---

## Missions

### GET /api/missions/available
List available missions for character's tier.

**Headers:** `Authorization: Bearer <token>` (with character)

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "missions": [
      {
        "id": "mission_basic",
        "name": "Standard Package Delivery",
        "type": "STANDARD",
        "baseCredits": 50,
        "baseXp": 15,
        "timeLimit": 30
      }
    ],
    "canAcceptNew": true,
    "currentTier": 3
  }
}
```

Doing the same standing mission again on one day (UTC) pays less: 50%, then 25%,
then 10% of the credits, XP and standing. `repeat_pay` is the share it pays now and
`effective_credits`, `effective_xp` and `reputation_reward` include it; `rewards.repeatPay` is the share
that was paid. Abandoned and failed runs do not count.

### GET /api/missions/active
Get current active mission.

**Headers:** `Authorization: Bearer <token>` (with character)

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "mission": {
      "instance": { "id": "inst_456", "status": "IN_PROGRESS" },
      "definition": { "name": "Express Delivery" },
      "checkpoints": []
    }
  }
}
```

### GET /api/missions/:id
Get mission details.

**Headers:** `Authorization: Bearer <token>` (with character)

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "mission": { ... },
    "requirements": [],
    "rewards": [],
    "isAccessible": true
  }
}
```

### POST /api/missions/:id/accept
Accept a mission.

**Headers:** `Authorization: Bearer <token>` (with character)

**Response:** `201 Created`
```json
{
  "success": true,
  "data": {
    "instance": { "id": "inst_456" },
    "mission": { "name": "Standard Delivery" },
    "message": "Mission accepted. Good luck, courier."
  }
}
```

### POST /api/missions/:id/action
Take an action during a mission.

**Headers:** `Authorization: Bearer <token>` (with character)

**Request Body:**
```json
{
  "actionType": "MOVE",
  "parameters": { "destination": "DOWNTOWN" }
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "result": { "success": true, "outcome": "MOVED" },
    "remainingObjectives": 2
  }
}
```

### POST /api/missions/:id/complete
Complete a mission.

**Headers:** `Authorization: Bearer <token>` (with character)

**Request Body:**
```json
{
  "outcome": "SUCCESS",
  "customerRating": 5
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "outcome": "SUCCESS",
    "rewards": {
      "credits": 55,
      "xp": 15,
      "ratingChange": 3
    }
  }
}
```

### POST /api/missions/:id/abandon
Abandon a mission.

**Headers:** `Authorization: Bearer <token>` (with character)

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "message": "Mission abandoned. Rating penalty applied.",
    "ratingPenalty": -5
  }
}
```

---

## Factions

Standing runs from -100 to 100: HOSTILE, UNFRIENDLY (-59), NEUTRAL (-19),
FRIENDLY (20), ALLIED (60), REVERED (90). The rules are in `src/game/factions.ts`.
Missions change it, and FRIENDLY and up earn 5, 10 or 20% extra on that faction's jobs.

### GET /api/factions
All factions, each with `color`, `isJoinable`, `activeWars` and `districts` (counts).

### GET /api/factions/:id
`faction`, `allies`, `enemies`, `activeWars`, `districts`, `jobs` and `stats`.

### GET /api/factions/:id/standing
**Headers:** `Authorization: Bearer <token>` (requires character)

`standing` (value, tier, membership, rank, missions completed), `perks`, `nextTier`,
`canJoin`, and `joinProblem` (why not, in words).

### GET /api/factions/:id/members
Members and anyone with positive standing, best first.
**Query:** `limit` (1-50, default 20), `offset`

### POST /api/factions/:id/join
Requires character. Errors: `NOT_JOINABLE`, `ALREADY_MEMBER`,
`INSUFFICIENT_REPUTATION` (needs 20), `RIVAL_MEMBER` (member of an enemy faction).

### POST /api/factions/:id/leave
Requires character. Costs 10 standing. Error: `NOT_MEMBER`.

### GET /api/factions/wars/active
Active wars with both sides' scores. Reading wars also brings them up to date: the
factions' own forces score hourly, finished wars pay out, and new ones start.

### GET /api/factions/wars/theater
Requires character. Everything the War Theater shows: `wars` with `objectives`, the
character's side and points; `districts`; recent `events`; `pastWars`; `operations`
with the character's odds; `cooldownEndsAt`; `rules`.

### POST /api/factions/wars/:warId/contribute
Requires character. Runs one operation for the character's side. The server decides
the result and the points.

**Request:**
```json
{ "contributionType": "BLOCKADE", "objectiveId": "war-dispatch-1" }
```

| Type | Points | Needs |
|------|--------|-------|
| `SUPPLY` | 20 | 100 credits |
| `INTEL` | 25 | Observation check |
| `BLOCKADE` | 30 | Driving check |
| `SABOTAGE` | 40 | Hacking check |

`objectiveId` is optional. Errors: `WAR_NOT_FOUND`, `NO_AFFILIATION`, `ON_COOLDOWN` (429, one
operation per 5 minutes), `INSUFFICIENT_FUNDS`, `OBJECTIVE_CLOSED`.

---

## Combat

Fights are turn-based and the server runs them; the client only sends what the player wants to do.
The rules are in `src/game/combat/engine.ts` and the enemies in `src/game/combat/enemies.ts`.
All `/fights` routes need a login with a selected character.

### GET /api/combat/fights
The open fight (`active`), health, weapons, healing items, street fights on offer (with locks and
cooldowns), record and history.

### POST /api/combat/fights
Start a street fight: `{ "encounterId": "enc-toll" }`. Errors: `TIER_REQUIREMENT`, `ON_COOLDOWN`
(30 minutes per fight), `IN_COMBAT` (one fight at a time). Mission fights start with a `COMBAT`
action on `/api/missions/:id/action`, which returns the `fightId`.

### GET /api/combat/fights/:id
One of your fights, open or finished.

### POST /api/combat/fights/:id/turn
Do one thing. A turn is one move and one action; the enemies answer when both are used, or on `END`.

| Body | Effect |
|------|--------|
| `{ "type": "MOVE", "x": 2, "y": 1 }` | Walk to a tile listed in `moves` |
| `{ "type": "ATTACK", "targetId": "enemy-1", "weapon": "melee" }` | Attack an entry listed in `attacks`, which has the chance |
| `{ "type": "ITEM", "itemId": "..." }` | Use a healing item from `items` |
| `{ "type": "AIM" }` | +3 on your next attack |
| `{ "type": "GUARD" }` | Harder to hit until your next turn |
| `{ "type": "ABILITY" }` | Your track's ability, once per fight. Does not use up the action |
| `{ "type": "FLEE" }` | Try to get away (`fleeChance`) |
| `{ "type": "END" }` | Let the enemies go |

The response is the whole fight. When it ends, `rewards` says what you got: credits, XP and items
for a win, or a bill of up to 40 credits for a loss. On a mission a win completes the step; running costs 10% of
the cargo and losing 25%, and the fight can be tried again.
Errors: `NOT_ALLOWED`, `NO_ITEM`, `FIGHT_OVER`, `TURN_ALREADY_TAKEN`.

### POST /api/combat/fights/patch-up
Heal between fights: free up to half health, then 1 credit a point.

---

## Durable Objects (Real-time)

### WebSocket Endpoints

#### WS /ws/war-theater
Tells the client when a war changes, so it can reload `/api/factions/wars/theater`.
Clients cannot change anything through it.

```json
{ "type": "WAR_UPDATE", "payload": { "warId": "war-dispatch", "characterId": "..." } }
```

#### WS /ws/world
Connect to world clock updates.

### REST Endpoints for Durable Objects

#### GET /api/world/time
Get the game time.

#### GET /api/world/weather
The weather now, its effects, until when it lasts, and the forecast. No login needed.

Weather follows from the clock (`src/game/weather.ts`): it is the same for
everyone, changes at most every 15 minutes, and is stored nowhere. A delivery
keeps the weather it started in.

---

## Internal/Admin Routes

> ⚠️ These endpoints should be protected in production.

### POST /internal/admin/seed
Seed database with game data.

### POST /internal/admin/cache/warm
Warm cache with static data.

### DELETE /internal/admin/cache
Clear all cache entries.

### GET /internal/admin/diagnostics
Get system diagnostics.

### GET /internal/admin/stats
How the game is doing: totals, and for the last `?days=7` (up to 90) new
accounts, couriers at work, money in and out by reason, and how each mission,
the daily jobs of each tier, and each weather go.

### POST /internal/tokens/create
Create a scoped CF API token. These routes are for operators too.

### POST /internal/tokens/revoke
Revoke a CF API token.

---

## Economy

Shops and the ledger. All routes need a login with a selected character. The
server sets every price; the rules are in `src/game/economy/shop.ts`.

### GET /api/economy/market
Every shop with today's stock and prices, what it pays for the items you carry
(`offers`), and why it is closed to you (`lockReason`: tier or standing). Stock
rotates at midnight UTC.

### POST /api/economy/vendors/:id/buy
```json
{ "itemId": "item-medpatch", "quantity": 2, "unitPrice": 40 }
```
`unitPrice` is the price you were shown. If it changed, nothing is bought and the
answer is 409 `PRICE_CHANGED`.

### POST /api/economy/vendors/:id/sell
```json
{ "inventoryId": "<inventory row>", "quantity": 1, "unitPrice": 20 }
```
Equipped, locked and quest items cannot be sold.

### POST /api/economy/vendors/:id/haggle
One Streetwise check per shop and day. Success gives 10% or 15% better prices
there until midnight UTC, for buying and selling. A double 1 makes them 5% worse.

### GET /api/economy/ledger?limit=20&offset=0
Money in and out, newest first, with the balance after each entry.

Errors: `SHOP_LOCKED`, `NOT_IN_STOCK`, `SOLD_OUT`, `TIER_REQUIREMENT`,
`INSUFFICIENT_FUNDS`, `TOO_MANY`, `PRICE_CHANGED`, `NOT_OWNED`, `NOT_WANTED`,
`ALREADY_HAGGLED`, `IN_COMBAT`.

---

## Progression

All need a login with a selected character and work on that character. Every
route returns the whole state.

| Route | What it does |
|---|---|
| `GET /api/progression` | Tier, XP, points left, skills, attributes, tracks |
| `POST /api/progression/skills/:code` | Train a skill one level for one skill point |
| `POST /api/progression/attributes/:code` | Raise an attribute by one for one attribute point |
| `POST /api/progression/track` | `{ "trackId": "track-vector" }`, once, from Tier 3 |
| `POST /api/progression/specialization` | `{ "specializationId": "spec-pilot" }`, once, from Tier 6 |

- Lifetime XP sets the tier (`TIER_XP` in `src/game/progression.ts`). Each tier
  gives the points in `tier_definitions`.
- Points left are computed (given minus trained), never stored. A new courier's
  first skill level is free.
- A skill cannot be higher than the tier. Attributes stop at 10. Each point of
  Endurance adds 10 health.
- A track and its specialization add to skill checks (`skill_bonuses`). The track
  also gives one fight ability (`src/game/combat/abilities.ts`).

Errors: `NO_POINTS`, `AT_LIMIT`, `NO_USE`, `TIER_REQUIREMENT`, `ALREADY_CHOSEN`.

---

## Achievements

All need a login with a selected character and work on that character.

| Route | What it does |
|---|---|
| `GET /api/achievements` | Every achievement with your progress, points and title |
| `POST /api/achievements/:code/claim` | Take the XP and credits of one you reached |
| `POST /api/achievements/title` | `{ "code": "ROAD_WORN" }` shows a title you claimed, `null` none |
| `GET /api/achievements/rankings` | Top ten by deliveries, fights won, war points and achievement points, and your place |

Progress is counted from the game's own records when asked; nothing reports it.
Each achievement names a stat in `src/game/achievements.ts` (`counter_type`) and
the number to reach (`counter_target`). To add one, insert a row in
`achievement_definitions`.

Errors: `NOT_REACHED`, `ALREADY_CLAIMED`, `NOT_EARNED`.

---

## People and stories

All need a login with a selected character and work on that character.

| Route | What it does |
|---|---|
| `GET /api/story` | The people you know (standing, stage, perk, whether they have news), how to meet the others, and your stories |
| `POST /api/story/:person/talk` | Start a conversation, or pick up the one you left |
| `POST /api/story/:person/say` | `{ "turn": 3, "option": 0 }` answers; an option can need a roll or cost credits |

`person` is `CHEN`, `JIN` or `TANAKA`. The two POST routes return `conversation`
(`turn`, `lines`, `options`; no options means it is over), `events` and the new
`overview`. `/say` also returns the `roll`.

The writing and the rules are in `src/game/story/`: `people/*.ts` for what people
say, `stories.ts` for the stories. The step counts come from the game's own
records, and rewards are paid once, through the ledger. At 51 standing each
person helps you: Chen adds 5% to delivery pay, Jin adds 1 to Driving, Dr. Tanaka
halves the price of first aid. `seed_data/dialogue_trees` holds the first draft
of the writing; the game does not read it.

Errors: `NOT_MET`, `MOVED_ON` (409, the line was already answered),
`NOT_AN_OPTION`, `INSUFFICIENT_FUNDS`.

---

## Contracts and loans

All need a login with a selected character and work on that character. The POST
routes return `{ note, overview }`: what happened, and what `GET` returns.

| Route | What it does |
|---|---|
| `GET /api/contracts` | Contracts on offer, signed and settled; your loans; who lends, how much and on what terms |
| `POST /api/contracts/:code/sign` | Sign a contract. Two can run at a time |
| `POST /api/contracts/:code/quit` | Leave one for its penalty |
| `POST /api/contracts/loans` | `{ "lender": "TIGERS", "amount": 200 }` borrows |
| `POST /api/contracts/loans/:id/pay` | `{ "amount": 100 }` pays all or part of a loan |
| `POST /api/contracts/loans/:id/ask` | Roll Reason for three more days, once, before it is late |
| `POST /api/contracts/loans/:id/face` | Fight the collectors of a late loan; returns the fight |

The terms are in `src/game/contracts.ts` and `src/game/loans.ts`. A contract
counts the deliveries the game recorded between signing and the end date, and is
settled when a mission ends or someone looks. What a loan costs follows from its
dates (UTC days): a fixed fee, then a charge for each late day that stops at the
amount borrowed. While a loan is late the lender takes a share of each
delivery's pay and nobody else lends. `POST /api/missions/:id/complete` lists
both in `deals`, and `GET /api/missions/available` says in `contract_note` what a
job does to a signed contract.

Errors: `NOT_ALLOWED` (with the reason), `ALREADY_SIGNED`, `BAD_AMOUNT`,
`INSUFFICIENT_FUNDS`, `ALREADY_ASKED`, `TOO_LATE`, `NOBODY_WAITS`, `CHANGED`
(409, try again).

---

## Drones

All need a login with a selected character and work on that character's drones.
The other routes return `{ note, overview }`: what happened, and what `GET` returns.

| Route | What it does |
|---|---|
| `GET /api/drones` | Your drones, today's errands, and the models for sale |
| `POST /api/drones/buy` | `{ "model": "MAGPIE" }` |
| `PATCH /api/drones/:id` | `{ "name": "Pixel" }` renames it |
| `POST /api/drones/:id/follow`, `/stay` | Take it along, or leave it at home. One can follow at a time |
| `POST /api/drones/:id/repair`, `/sell` | Prices follow from its condition |
| `POST /api/drones/:id/send` | `{ "errand": "STREET" }` |
| `POST /api/drones/:id/recall` | Call it back early, for nothing |
| `POST /api/drones/:id/collect` | Collect what it brought once it is back |

Models, errands and rules are in `src/game/drones.ts`. What an errand brings is
rolled when the drone leaves and shown when it is collected. The drone that
follows adds to skill checks, spares cargo or adds armor, and wears down. It
cannot be changed during a mission or fight.

Errors: `NOT_ALLOWED` (with the reason), `INSUFFICIENT_FUNDS`, `AWAY`, `HOME`,
`BACK`, `BROKEN`, `NOT_DAMAGED`, `ON_THE_JOB`, `GONE` (409, that errand is taken
for today), `CHANGED` (409, try again).

---

## Daily jobs

Each tier gets three jobs a day, the same for everyone in it, made from the date
and the templates in `src/game/jobs.ts`. They are in `GET /api/missions/available`
with `daily: true` and are accepted and completed like any mission. Each can be
taken once. The first one of the day has an `extra`, an item that comes with
undamaged cargo. Days start at midnight UTC.

The same response has `weather`: what it is, what it does to pay and checks, and
the forecast. `effective_credits` already includes it.

Errors when accepting: `JOB_GONE` (another day or tier) and `JOB_TAKEN`, both 409.

## Settings

All need a login, not a character.

| Route | What it does |
|---|---|
| `GET /api/settings` | Your account, and your settings (`null` until you change one) |
| `PATCH /api/settings` | Any of `theme`, `textSize`, `motion`, `messages` |
| `PATCH /api/settings/account` | `{ "displayName": "Marcus" }`, `null` for none |
| `POST /api/settings/password` | `{ "current": "…", "next": "…" }`. Signs out the other devices |
| `POST /api/settings/sign-out-others` | Just that |

The last two return new tokens for this device. Older ones stop working at once.

Errors: `WRONG_PASSWORD`, `SAME_PASSWORD`, `CHANGED` (try again).

## Analytics

`GET /api/analytics?days=14` (7, 14 or 30) is the record of the selected
character: deliveries and money per day, money by reason, jobs, and weather.
Numbers about all players are for operators: `GET /internal/admin/stats`, and:

### GET /api/balance
What players do in the last `?days=30` (1 to 90), next to what the numbers should
do. Needs an account with the role `ADMIN`, or the `X-Admin-Token` header; the page
`/balance` shows it, linked from an operator's settings.

| Field | Contents |
|-------|----------|
| `tiers` | Per tier: daily jobs as played and as expected (pay, cargo, undamaged), how many got there and after how many days and missions (of all time), and what couriers there hold, earned and spent |
| `checks` | Skill checks of mission steps by tier and by skill: tries, share passed, share their odds promised |
| `missions`, `fights` | Standing missions; fights by encounter and by the courier's tier |
| `errands`, `loans`, `contracts`, `money` | Profit after repairs, how they ended, credits in and out by reason |

What is expected comes from `src/game/balance.ts`. `npm run balance` prints it
without a server or players, along with simulated fights and drone errands.

To make somebody an operator: `UPDATE users SET role = 'ADMIN' WHERE email = '…'`.

---

## Error Codes

| Code | Description |
|------|-------------|
| `UNAUTHORIZED` | Authentication required |
| `FORBIDDEN` | Access denied |
| `INVALID_TOKEN` | JWT is invalid |
| `TOKEN_EXPIRED` | JWT has expired |
| `NOT_FOUND` | Resource not found |
| `VALIDATION_ERROR` | Input validation failed |
| `NO_CHARACTER` | No character selected |
| `TIER_TOO_LOW` | Character tier insufficient |
| `MISSION_ACTIVE` | Already have active mission |
| `INSUFFICIENT_REPUTATION` | Need higher faction reputation |
| `INTERNAL_ERROR` | Server error |

---

## Rate Limits

| Endpoint Category | Rate Limit |
|-------------------|------------|
| Authentication | 10 req/min |
| API Read | 60 req/min |
| API Write | 30 req/min |
| WebSocket | 1 connection/session |

---

*"The Algorithm sees all. Deliver efficiently."*
