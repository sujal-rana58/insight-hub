# Product Requirements Document (PRD) - InsightHub

## 1. Executive Summary
**InsightHub** is a production-grade, dual-database AI research, notes management, and LLM analytics platform. It provides users with rapid, intelligent note generation, automatic entity and sentiment structuring, tag-based categorization, real-time AI response streaming via Server-Sent Events (SSE), and comprehensive operational metrics tracking token consumption and cost estimation.

InsightHub relies on a **Dual-Database Architecture**:
- **MongoDB (via Mongoose):** Handles unstructured/flexible note documents, array tag indexes, nested AI metadata, and aggregation pipelines.
- **PostgreSQL (via Prisma ORM):** Handles strict relational user accounts, role-based access permissions, and transactional usage audit logs for accurate token spend tracking.

---

## 2. Target Persona & User Problem

### Target Personas
1. **AI Researchers & Knowledge Workers:** Need an intelligent workspace to summarize long papers, pull key action items, and categorize notes with zero friction.
2. **Platform Administrators & Tech Leads:** Require total visibility into AI token consumption, API costs, user quota consumption, and underlying system runtime behavior.

### Key User Problems Solved
- **Information Overload:** Automatic extraction of summary, action items, sentiment, and priority levels using Gemini LLM JSON Schema outputs.
- **Cost Opacity in AI Apps:** Granular per-request token counting and real-time cost estimation logged transactionally in PostgreSQL.
- **Rigid Storage Solutions:** Blending relational persistence (strict user roles, audit trails) with document storage (flexible notes schema, tag aggregations).

---

## 3. Functional Requirements

### FR1: Role-Based Authentication & Authorization
- **FR1.1:** Secure registration and login supporting `USER` and `ADMIN` roles.
- **FR1.2:** Password security enforced via `bcryptjs` (salt factor 12).
- **FR1.3:** Stateless Bearer Token authorization using JSON Web Tokens (JWT) with configurable expiration (`JWT_EXPIRES_IN`).
- **FR1.4:** Role-based guard middleware (`roleCheck("ADMIN")`) restricting privileged analytics and administrative user management routes.

### FR2: Note Document Management
- **FR2.1 (Full CRUD):** Create, read, update, and delete note records.
- **FR2.2 (Tag Categorization):** Dynamic tag attachment (array of string tags with multi-key indexing in MongoDB).
- **FR2.3 (Search & Filter):** Regex-based text search over `title` and `content` fields alongside exact tag filtering with pagination.
- **FR2.4 (AI Metadata Association):** Embedded `aiStructuredOutput` subdocument capturing `summary`, `actionItems`, `sentiment` (`positive`, `neutral`, `negative`), and `priority` (`LOW`, `MEDIUM`, `HIGH`).

### FR3: AI Engine & Guardrails
- **FR3.1 (Structured Data Extraction):** Native integration with Google Gemini API (`@google/genai` / REST) using JSON Schema constraint mode.
- **FR3.2 (Prompt Injection Defense):** Multi-pattern regex defense suite detecting jailbreak commands (e.g. `ignore previous instructions`, `DAN mode`, `system:`) and input sanitization (trimming control characters and length capping to 8,000 characters).
- **FR3.3 (SSE Response Streaming):** Real-time text streaming via Server-Sent Events (`/api/ai/stream`) returning incremental text chunks and token counters.
- **FR3.4 (Token Accounting):** Dynamic calculation of prompt and completion token counts and automatic cost allocation per request.

### FR4: Operational Analytics & Audit Logging
- **FR4.1 (Relational Audit Trail):** Atomic insertion of `UsageLog` records containing `userId`, `endpoint`, `tokensUsed`, and `costEst` via Prisma transactions.
- **FR4.2 (SQL JOIN Analysis):** System-wide user token usage summary aggregated via Prisma relational queries (`prisma.user.findMany({ include: { logs: true } })`).
- **FR4.3 (MongoDB Aggregation Pipelines):** Tag usage distribution, sentiment distribution, and note creation metrics computed via MongoDB `$match` -> `$unwind` -> `$group` -> `$sort` pipelines.

### FR5: System Internals & Educational Visualizer
- **FR5.1:** Interactive visualizer (`/js-demo`) demonstrating core JavaScript execution concepts: Closures (token bucket rate limiter), Event Loop queue timing (Sync vs Microtasks vs Macrotasks), Hoisting behavior (`var` vs `let`/`const` vs function declaration), and Promises vs Callbacks conversion.

---

## 4. Non-Functional Requirements

- **Latency & Performance:** Sub-200ms response times for core database read/write queries.
- **API Protection & Rate Limiting:** Private closure-based rate limiters (`globalLimiter`: 60 req/min, `strictLimiter`: 10 req/min) returning `429 Too Many Requests` with reset headers.
- **Error Handling & Resilience:** Centralized Express error boundary handling custom operational errors (`AppError`), Zod validation failures (400), and database connection retries.
- **Security:** Standardized CORS policies, sanitized AI inputs, hashed passwords, and token expiration validation.
- **User Interface:** Responsive, dark-themed Tailwind CSS UI with responsive navigation, skeleton loaders, inline error banners, and interactive Recharts data visualizations.
