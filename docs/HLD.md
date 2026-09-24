# High-Level Design (HLD) - InsightHub

## 1. System Topology Architecture

```
+-----------------------------------------------------------------------------------+
|                                 CLIENT TIER                                       |
|                                                                                   |
|    +-------------------------------------------------------------------------+    |
|    |                      React 18 + Vite SPA (Client Router)                |    |
|    |  - Pages: Dashboard, Notes Workspace, AI Note Editor, Analytics, JS Demo|    |
|    |  - Hooks: useAuth, useAsync                                             |    |
|    |  - API Client: Fetch API + EventSource SSE Reader                       |    |
|    +------------------------------------+------------------------------------+    |
+-----------------------------------------|-----------------------------------------+
                                          | HTTP / REST & SSE (Port 5000 / Port 80)
                                          v
+-----------------------------------------------------------------------------------+
|                                APPLICATION TIER                                   |
|                                                                                   |
|    +-------------------------------------------------------------------------+    |
|    |                            Express.js Server                            |    |
|    |                                                                         |    |
|    |   +-----------------------------------------------------------------+   |    |
|    |   |                       Middleware Pipeline                        |   |    |
|    |   |  CORS -> Express JSON -> Global/Strict RateLimiter (Closure)    |   |    |
|    |   |  -> Auth JWT Verification -> Zod Schema Validator               |   |    |
|    |   +--------------------------------+--------------------------------+   |    |
|    |                                    |                                    |    |
|    |   +--------------------------------v--------------------------------+   |    |
|    |   |                       Controllers Layer                         |   |    |
|    |   |  AuthController | NotesController | AIController | AnalyticsCtrl    |   |    |
|    |   +-------------------+--------------------+------------------------+   |    |
|    +-----------------------|--------------------|----------------------------+    |
+----------------------------|--------------------|---------------------------------+
                             |                    |
            +----------------+                    +-----------------+
            | REST / Gemini SDK                                     | Mongoose / Prisma ORM
            v                                                       v
+-----------------------+                         +---------------------------------+
|      EXTERNAL         |                         |        PERSISTENCE TIER         |
|      AI TIER          |                         |                                 |
|                       |                         |   +-------------------------+   |
|  Google Gemini API    |                         |   |   PostgreSQL (Prisma)   |   |
|  (JSON Schema Mode &  |                         |   | - Users, Roles, Logins  |   |
|   SSE Text Stream)    |                         |   | - UsageLog Audit Trail  |   |
|                       |                         |   +-------------------------+   |
|  Optional: OpenAI API |                         |   |    MongoDB (Mongoose)   |   |
|                       |                         |   - Flexible Note Documents |   |
+-----------------------+                         |   - Nested AI Metadata      |   |
                                                  |   - Multi-key Tag Indexing  |   |
                                                  |   +-------------------------+   |
                                                  +---------------------------------+
```

---

## 2. Core Component Boundaries

### 2.1 Presentation Layer (Frontend)
- **Vite React SPA:** Single-page application written in modern React 18 with functional components, hooks, and clean routing.
- **Client Router (`react-router-dom`):** Declarative route structure protecting non-public pages (`/`, `/notes`, `/editor`, `/analytics`, `/js-demo`) via `ProtectedRoute`.
- **State Management & Async Handlers:** `AuthProvider` custom context persisting JWTs in `localStorage` and `useAsync` hook managing asynchronous fetch lifecycles with state flags (`loading`, `error`, `data`).
- **Data Visualization:** Built with `recharts` for tag distribution bar charts, sentiment pie charts, and token cost trends.

### 2.2 Application Layer (Backend API Engine)
- **Node.js + Express.js Framework:** Configured with native ES Modules (`"type": "module"`).
- **Custom Middleware Pipeline:**
  1. `cors`: Configures cross-origin requests.
  2. `globalLimiter` / `strictLimiter`: State-encapsulated closures executing IP token bucket rate limiting.
  3. `authMiddleware`: Decodes JWT tokens from `Authorization: Bearer <token>` and enforces `req.user` payload.
  4. `roleCheck("ADMIN")`: Prevents non-admin access to sensitive data endpoints.
  5. `validateRequest(schema)`: Intercepts request payloads and validates body/query/params using Zod schemas before reaching controllers.
  6. `errorMiddleware`: Centralized error boundary translating operational `AppError` instances into HTTP status responses.

### 2.3 Persistence Layer & Dual-Database Rationale
InsightHub implements a **polyglot persistence pattern** leveraging the unique strengths of two database models:

| Database System | ORM / Driver | Data Domain | Architectural Rationale |
| :--- | :--- | :--- | :--- |
| **PostgreSQL** | Prisma ORM | User accounts, Roles, `UsageLog` audit trails | Strict ACID guarantees, foreign key cascades, transactional token logging, relational aggregation JOINs. |
| **MongoDB** | Mongoose | Note documents, tag arrays, AI summaries | Unstructured text storage, dynamic schema evolution for AI outputs, high-performance array indexing, native MongoDB `$unwind` and `$group` pipeline aggregations. |

### 2.4 AI Gateway Subsystem
- **Provider Abstraction:** Wrapper facilitating communication with Google Gemini API (`gemini-1.5-flash`) or OpenAI API.
- **Prompt Injection Defense Engine:** `utils/promptSafety.js` inspects input text using regular expressions against injection vectors and sanitizes raw input before dispatching to LLM endpoints.
- **Streaming Gateway:** HTTP Server-Sent Events (SSE) stream text chunks back to the client while accumulating token usage.
- **Audit Logger Transaction:** Upon completion of AI operations, a database transaction writes usage stats to PostgreSQL `usage_logs`.
