# Low-Level Design (LLD) - InsightHub

## 1. Entity Relationship & Schema Models

### 1.1 PostgreSQL Prisma Schema Model
Relational persistence handles user access control and token usage audit logs.

```mermaid
erDiagram
    USER ||--o{ USAGE_LOG : "generates (1:N)"

    USER {
        string id PK "UUIDv4"
        string email UK "Unique B-Tree Indexed Email"
        string password "Bcrypt Hashed Password String"
        Role role "Enum: USER, ADMIN"
        datetime createdAt "Timestamp"
    }

    USAGE_LOG {
        string id PK "UUIDv4"
        string userId FK "References User.id (OnDelete Cascade)"
        string endpoint "API Route Path String"
        int tokensUsed "Calculated Token Count"
        float costEst "Estimated Financial Cost in USD"
        datetime createdAt "B-Tree Indexed Timestamp"
    }
```

#### Indexing Strategy:
- `User`: Unique index on `email`.
- `UsageLog`: B-Tree index on `userId` (`@@index([userId])`), B-Tree index on `createdAt` (`@@index([createdAt])`).

---

### 1.2 MongoDB Mongoose Schema Model
Document persistence stores notes and dynamic AI extractions.

```json
{
  "_id": "ObjectId",
  "userId": "String (Indexed)",
  "title": "String (Required, Trimmed)",
  "content": "String (Required)",
  "tags": ["String (Multikey Index)"],
  "aiStructuredOutput": {
    "summary": "String",
    "actionItems": ["String"],
    "sentiment": "String (Enum: positive | neutral | negative)",
    "priority": "String (Enum: LOW | MEDIUM | HIGH)"
  },
  "createdAt": "ISODate (Compound Indexed with userId)",
  "updatedAt": "ISODate"
}
```

#### Indexing Strategy:
- `NoteSchema.index({ userId: 1 })`
- `NoteSchema.index({ tags: 1 })`
- `NoteSchema.index({ userId: 1, createdAt: -1 })`

---

## 2. API Contract & Status Code Matrix

| Endpoint | Method | Auth Guard | Request Payload | Success Response Schema | Status Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/api/auth/register` | `POST` | Public | `{ email, password, role? }` | `{ success: true, data: { user, token } }` | `201`, `400`, `500` |
| `/api/auth/login` | `POST` | Public | `{ email, password }` | `{ success: true, data: { user, token } }` | `200`, `401`, `500` |
| `/api/auth/profile` | `GET` | Bearer JWT | None | `{ success: true, data: user }` | `200`, `401`, `404`, `500` |
| `/api/notes` | `GET` | Bearer JWT | Query: `page, limit, tag, search` | `{ success: true, data: { notes: [], pagination } }` | `200`, `401`, `500` |
| `/api/notes/:id` | `GET` | Bearer JWT | Params: `id` | `{ success: true, data: note }` | `200`, `401`, `404`, `500` |
| `/api/notes` | `POST` | Bearer JWT | `{ title, content, tags?, aiStructuredOutput? }` | `{ success: true, data: note }` | `201`, `400`, `401`, `500` |
| `/api/notes/:id` | `PUT` | Bearer JWT | `{ title?, content?, tags?, aiStructuredOutput? }` | `{ success: true, data: note }` | `200`, `400`, `401`, `404`, `500` |
| `/api/notes/:id` | `DELETE` | Bearer JWT | Params: `id` | `{ success: true, message }` | `200`, `401`, `404`, `500` |
| `/api/ai/analyze` | `POST` | Strict Limiter + JWT | `{ text }` | `{ success: true, data: { structured, tokensUsed } }` | `200`, `400`, `401`, `429`, `502`, `500` |
| `/api/ai/stream` | `POST` | Strict Limiter + JWT | `{ text }` | SSE Text Event Stream (`data: { chunk, tokensUsed }`) | `200`, `400`, `401`, `429`, `502`, `500` |
| `/api/analytics/usage` | `GET` | Bearer JWT | None | `{ success: true, data: [ { userId, email, totalTokens... } ] }` | `200`, `401`, `500` |
| `/api/analytics/costs` | `GET` | Bearer JWT | None | `{ success: true, data: { totalTokens, dailyBreakdown } }` | `200`, `401`, `500` |
| `/api/analytics/costs/:userId`| `GET` | Admin Role + JWT | Params: `userId` | `{ success: true, data: { totalTokens, dailyBreakdown } }` | `200`, `401`, `403`, `404`, `500` |
| `/api/analytics/tags` | `GET` | Bearer JWT | None | `{ success: true, data: { totalNotes, tagDistribution } }` | `200`, `401`, `500` |

---

## 3. Middleware Execution Flow

```mermaid
sequenceDiagram
    autonumber
    actor Client
    participant CORS as CORS Middleware
    participant JSON as JSON Parser
    participant RateLimiter as Rate Limiter (Closure Map)
    participant Auth as Auth Middleware (JWT)
    participant Zod as Zod Validation Middleware
    participant Ctrl as Controller Action
    participant DB as Postgres / Mongo DB
    participant Err as Error Middleware

    Client->>CORS: HTTP Request (Headers + Body)
    alt Invalid Origin
        CORS-->>Client: 403 Forbidden
    else Valid Origin
        CORS->>JSON: Pass Request
    end

    JSON->>RateLimiter: Parsed Body
    alt Rate Limit Exceeded
        RateLimiter-->>Client: 429 Too Many Requests (X-RateLimit-Reset)
    else Under Limit
        RateLimiter->>Auth: Next()
    end

    alt Auth Header Missing / Token Invalid
        Auth-->>Client: 401 Unauthorized
    else Valid Bearer Token
        Auth->>Zod: Attach req.user & Next()
    end

    alt Schema Validation Fails
        Zod-->>Client: 400 Bad Request (Field Errors)
    else Validation Passes
        Zod->>Ctrl: Attach req.validated & Next()
    end

    Ctrl->>DB: Query / Transaction
    alt DB Query Succeeds
        DB-->>Ctrl: Result Data
        Ctrl-->>Client: 200 / 201 Success Response
    else Operational / DB Exception
        DB-->>Ctrl: Throw Error
        Ctrl->>Err: Next(error)
        Err-->>Client: Standardized JSON Error Response (500/502)
    end
```

---

## 4. Core JavaScript Internals Specification

The module `src/utils/jsFundamentals.js` implements runnable demonstrations of critical V8/JavaScript execution mechanisms:

### 4.1 Closures & Lexical Scoping
- **Mechanism:** A closure is the combination of a function bundled together with references to its surrounding lexical environment.
- **Implementation (`demonstrateClosures`):** `createTokenBucket(limit, refillRate)` encapsulates private variables `tokens` and `lastRefill` within its lexical scope. The returned object exposes `consume()` and `getTokens()`, allowing state mutation without polluting global scope or granting external code direct variable access.

### 4.2 Event Loop Execution Order & Microtask vs Macrotask Queue Timing
- **Mechanism:** JavaScript is single-threaded. The event loop prioritizes synchronous execution frame by frame. When synchronous execution completes, the engine processes the entire **Microtask Queue** (Promises, `queueMicrotask`, `process.nextTick`) to completion before picking up the next item from the **Macrotask Queue** (`setTimeout`, `setImmediate`, I/O).
- **Execution Order Specification (`demonstrateEventLoop`):**
  1. Synchronous block runs first.
  2. `process.nextTick` executes immediately after synchronous code (Node.js microtask queue head).
  3. `Promise.resolve().then(...)` and `queueMicrotask(...)` execute next in the microtask phase.
  4. `setTimeout(..., 0)` and `setImmediate(...)` execute in the subsequent macrotask loop tick.

### 4.3 Hoisting & Temporal Dead Zone (TDZ)
- **Mechanism:** Variable and function declarations are moved to the top of their containing scope during compilation phase.
  - `function` declarations: Fully hoisted with their implementation attached.
  - `var` declarations: Hoisted and initialized with `undefined`. Access before line of declaration returns `undefined`.
  - `let` / `const` declarations: Hoisted to the scope block, but left in an uninitialized state called the **Temporal Dead Zone (TDZ)**. Accessing a `let` or `const` variable before its declaration line throws a `ReferenceError`.
- **Implementation (`demonstrateHoisting`):** Traces `typeof` behavior before and after declarations, capturing TDZ `ReferenceError` exceptions gracefully.

### 4.4 Promises vs Callback-Based Async Patterns
- **Mechanism:** Converting legacy error-first callback patterns `(err, result) => {}` to `Promise`-based async/await syntax avoids callback nesting ("callback hell") and unifies error propagation via standard try/catch logic.
- **Implementation (`demonstratePromisesVsCallbacks`):** Provides a generic `promisify(fn)` wrapper and demonstrates `Promise.allSettled()` handling concurrent success and failure states gracefully.
