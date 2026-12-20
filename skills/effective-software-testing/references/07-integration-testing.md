# Integration Testing

Verify that **two or more modules work together properly**—focusing on
interfaces, data flow, real dependencies, and cross-module error handling.

Position in the Testing Pyramid: **after unit tests, before system/E2E tests**,
run incrementally during development and automatically inside CI/CD.

---

## 1. Five Classic Integration Defect Classes

1. **Data format mismatch:** Module A emits `"price": "12000"` (string); Module B expects a number.
2. **Unsynchronized API changes:** Backend changes `/login` payload shape; client still expects the old schema.
3. **Database schema mismatch:** Table column renamed/added without updating repository queries.
4. **Inconsistent business logic across modules:** Cart applies `10%` discount while Payment applies `5%`.
5. **Race condition / shared state corruption:** Concurrent module access corrupts shared resources.

---

## 2. Four Integration Strategies

| Strategy | How It Works | Doubles Used | Best For | Trade-Off |
|---|---|---|---|---|
| **Big-Bang** | Combine and test all modules at once | None | Very small, stable systems | Fast setup, hard root-cause isolation & high failure risk |
| **Top-Down** | Start at high-level modules, step downward | **Stubs** (replace lower modules) | Hierarchical systems needing early architecture validation | Many stubs; low-level modules tested late |
| **Bottom-Up** | Start at low-level modules (DB, API, utils), step upward | **Drivers** (replace upper modules) | Infrastructure-heavy systems | Minimal stubs; main user flow tested last |
| **Hybrid / Sandwich** | Run Top-Down and Bottom-Up in parallel, meeting in the middle | Both **stubs** and **drivers** | Multilayer apps (`UI -> Service -> Repo -> DB`), microservices | Faster overall; requires careful planning |

**Prefer incremental strategies** (Top-Down, Bottom-Up, Hybrid) over unplanned
Big-Bang integration.

---

## 3. Target Areas & Dependency Types

**Five Target Areas:**
1. Inter-module interfaces (signatures, request/response formats).
2. Data flow (accuracy, type preservation, transformations).
3. Inter-service communication (REST/JSON, gRPC, events).
4. Inter-module error handling (retries, fallbacks, logging).
5. Real dependency behavior (DB, filesystem, utilities).

**Six Dependency Categories:**
- **Database:** Queries, transactions, schema/constraints, timeouts.
- **External / Third-Party API:** Schema changes, auth tokens, rate limits, timeouts.
- **Internal Microservices:** Service contracts, data sync, call chains.
- **File System / Cloud Storage:** Paths, permissions, encoding, S3/GCS.
- **Auth / Authorization:** Token validation, sessions, RBAC enforcement.
- **Message Broker:** Kafka, RabbitMQ, Redis Streams, delivery & idempotency.

---

## 4. Eight-Step Workflow & Tooling

1. Identify modules to integrate.
2. Analyze dependencies and interfaces.
3. Choose strategy (Top-Down, Bottom-Up, Hybrid).
4. Prepare drivers/stubs where needed.
5. Prepare isolated test environment and representative test data.
6. Execute integration tests incrementally.
7. Analyze errors, fix defects, and record logs.
8. Repeat until all target modules are integrated.

**Modern Tooling:**
- Runners: NUnit / xUnit, JUnit, PyTest.
- API testing: Postman / Newman, REST Assured, SuperTest.
- UI integration: Playwright, Cypress, Selenium.
- API virtualization: **WireMock** (external HTTP APIs).
- Environment simulation: **Docker**, **TestContainers** (real DB, broker, cache).
- CI/CD: GitHub Actions, GitLab CI, Jenkins.

---

## 5. Worked Case Study: Checkout -> Payment Service

Integration flow: `Checkout Service` -> `Payment Service` -> external Bank API -> order status update.

**Required Test Cases (happy + failure paths):**
1. **Payment succeeds** -> order status transitions to `Paid`.
2. **Payment fails** -> order stays `Pending`, error is logged/stored.
3. **Bank API times out** -> `Checkout` retries up to max `N` times.
4. **Bank response violates schema** -> `Payment Service` rejects payload safely.

---

## 6. Seven Best Practices vs. Seven Common Mistakes

| Best Practice | Mistake to Avoid |
|---|---|
| 1. Integrate incrementally | Using Big-Bang integration without a plan |
| 2. Use an isolated test environment | Non-repeatable tests with leaking state |
| 3. Automate integration tests in CI/CD | Calling real external production APIs |
| 4. Mock/virtualize **only external dependencies** | Mocking internal modules instead of testing real integration |
| 5. Use consistent, representative test data | Inconsistent environments across machines/CI |
| 6. Maintain clear logging & error reporting | Testing only the happy path |
| 7. Document inter-module contracts | Poorly documented interfaces & ignored observability |
