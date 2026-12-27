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
Get the weather.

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
Get game statistics.

### POST /internal/tokens/create
Create a scoped CF API token.

### POST /internal/tokens/revoke
Revoke a CF API token.

---

## Economy

### GET /api/economy/currencies
List all available currencies.

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "currencies": [
      {
        "id": "curr_credits",
        "code": "CREDITS",
        "name": "Neo Credits",
        "symbol": "₡",
        "is_primary": 1,
        "exchange_rate_to_primary": 1.0
      }
    ]
  }
}
```

### GET /api/economy/balance
Get character's current balances. Requires character selection.

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "wallet": { "primary": 1000, "currencies": {} },
    "bank": {},
    "crypto": {},
    "stashes": {},
    "stats": {
      "totalEarnedCareer": 0,
      "totalSpentCareer": 0,
      "totalDebt": 0,
      "creditScore": 500,
      "creditLimit": 1000,
      "creditUtilized": 0
    }
  }
}
```

### GET /api/economy/transactions
Get transaction history (paginated). Requires character selection.

**Query Parameters:**
- `limit` (optional): Number of results (1-100, default 20)
- `offset` (optional): Starting offset (default 0)

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "transactions": [
      {
        "id": "txn_abc123",
        "occurred_at": "2026-01-20T12:00:00.000Z",
        "transaction_type": "PURCHASE",
        "amount": 500,
        "is_income": 0,
        "description": "Purchased 1x Stim Pack"
      }
    ],
    "pagination": { "limit": 20, "offset": 0, "total": 1 }
  }
}
```

### POST /api/economy/transfer
Transfer funds between accounts. Requires character selection.

**Request Body:**
```json
{
  "amount": 500,
  "fromAccount": "wallet",
  "toAccount": "bank",
  "description": "Savings deposit"
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "transactionId": "txn_abc123",
    "amount": 500,
    "from": "wallet",
    "to": "bank",
    "message": "Transferred 500 credits from wallet to bank"
  }
}
```

### GET /api/economy/vendors
List vendors near character's location. Requires character selection.

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "vendors": [
      {
        "id": "vendor_abc",
        "vendor_type": "GENERAL",
        "specialization": "Medical",
        "npc_name": "Doc Sully",
        "location_name": "Back Alley Clinic"
      }
    ],
    "location": "loc_downtown_01"
  }
}
```

### GET /api/economy/vendors/:id
Get vendor details and inventory. Requires character selection.

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "vendor": {
      "id": "vendor_abc",
      "type": "GENERAL",
      "buyPriceModifier": 1.1,
      "sellPriceModifier": 0.5,
      "haggleDifficulty": 8,
      "acceptsStolen": false,
      "acceptsContraband": false,
      "npc": { "id": "npc_123", "name": "Doc Sully" }
    },
    "inventory": {
      "base": [{ "itemId": "item_001", "quantity": 10, "price": 55, "item": {...} }],
      "rotating": [],
      "limited": []
    }
  }
}
```

### POST /api/economy/vendors/:id/buy
Purchase item from vendor. Requires character selection.

**Request Body:**
```json
{
  "itemId": "item_001",
  "quantity": 2,
  "paymentMethod": "wallet"
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "transactionId": "txn_abc123",
    "inventoryId": "inv_xyz789",
    "item": { "id": "item_001", "name": "Stim Pack", "quantity": 2 },
    "price": { "unitPrice": 55, "quantity": 2, "total": 110 },
    "paymentMethod": "wallet"
  }
}
```

### POST /api/economy/vendors/:id/sell
Sell item to vendor. Requires character selection.

**Request Body:**
```json
{
  "inventoryItemId": "inv_xyz789",
  "quantity": 1
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "transactionId": "txn_abc124",
    "item": { "id": "item_001", "name": "Stim Pack", "quantity": 1 },
    "price": { "unitPrice": 25, "quantity": 1, "total": 25 }
  }
}
```

### POST /api/economy/vendors/:id/haggle
Attempt to negotiate a better price. Requires character selection.

**Request Body:**
```json
{
  "itemId": "item_001",
  "action": "buy",
  "proposedPrice": 45
}
```

**Response:** `200 OK`
```json
{
  "success": true,
  "data": {
    "haggleResult": "SUCCESS",
    "roll": { "dice": 9, "modifier": 1, "total": 10, "target": 8 },
    "prices": { "original": 55, "proposed": 45, "final": 50, "discount": 5 },
    "vendorReaction": "The vendor sighs and nods reluctantly."
  }
}
```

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
