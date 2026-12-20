# Test Doubles & Designing for Testability

Isolate units from slow, flaky, or side-effecting external dependencies while
avoiding brittle, over-mocked tests.

---

## 1. Testability: Controllability & Observability

```text
[Controllability: inputs, initial state, dependencies]
  -> [Unit Under Test]
    -> [Observability: return values, state changes, external interactions]
```

**Three Prerequisites for Testable Code:**
1. **Depend on abstractions (interfaces)**, not concrete classes.
2. **Inject dependencies** via constructor/parameters—never instantiate them
   inside business logic with `new`.
3. **Eliminate hidden inputs** (time, randomness, static I/O, globals).

An **interface acts as a seam**: production code plugs in the real adapter;
tests plug in a test double without modifying the unit under test.

### Hidden Inputs Table

| Hidden Input | Problem Example | Testing Failure | Seam Solution |
|---|---|---|---|
| **System Time** | `DateTime.Now`, `time.Now()` | "Friday discount" passes only on Fridays | Inject `IClock`, pass fixed-time **Stub** |
| **Randomness** | `new Random().Next()`, `Math.random()` | Non-deterministic output | Inject `IRandom`, pass fixed **Stub** |
| **Static I/O** | `File.ReadAllText(path)` | Cannot swap; hits real OS/filesystem | Inject `IFileReader`, pass **Stub** or **Fake** |
| **Global / Singleton** | `Config.Instance.ApiKey` | Mutable shared state leaks across tests | Inject `IConfig`, pass **Stub** |

---

## 2. Five Test Doubles (Meszaros, 2007)

Grouped by verification style:
- **State Verification** (provide data -> assert final result/state): **Dummy, Stub, Fake**
- **Behavior Verification** (observe calls -> assert interaction): **Spy, Mock**

| Type | Role | What Is Verified | Complexity | Typical Example |
|---|---|---|---|---|
| **Dummy** | Fill required parameter; never called | Nothing (unused) | Very low | `DummyLogger` no-op |
| **Stub** | Return predefined fixed values | Final state / output | Low | `StubExchangeRate` returning `15000m` |
| **Fake** | Lightweight, **working** in-memory implementation | Final state / output | Medium | `InMemoryUserRepository` backed by a `List<T>` |
| **Spy** | Record calls (count, args) for later assertions | Behavior (simple) | Medium | `EmailSpy` tracking `SendCalls`, `LastAddress` |
| **Mock** | Verify strict interaction expectations (count, order, args) | Behavior (strict) | High | `mockEmail.Verify(e => e.SendEmail(...), Times.Once)` |

### Selection Decision Tree

1. **Is the dependency used in this test scenario?**
   - No -> **Dummy**
   - Yes -> go to 2
2. **Are you verifying the final outcome (state) or the outgoing call (behavior)?**
   - **State:** Is a fixed return value enough?
     - Yes -> **Stub**
     - No -> **Fake**
   - **Behavior:** Do you need strict call count/order expectations?
     - No -> **Spy**
     - Yes -> **Mock**

**Simplicity Hierarchy:** `Dummy` before `Stub`, `Stub` before `Fake`, and
`Mock` only when an external interaction genuinely matters.

---

## 3. Mocking Library Dual Roles

Most mocking libraries can act as either a **Stub** or a **Mock**:

| Role | Moq (C# / NUnit) | Mockito (Java / JUnit) |
|---|---|---|
| **As Stub** | `rate.Setup(r => r.GetRate("USD")).Returns(15000m);` | `when(rate.getRate("USD")).thenReturn(new BigDecimal("15000"));` |
| **As Mock** | `email.Verify(e => e.SendEmail(addr, It.IsAny<string>()), Times.Once);` | `verify(email, times(1)).sendEmail(eq(addr), anyString());` |

---

## 4. Five Test-Double Anti-Patterns

| Anti-Pattern | Problem | Fix |
|---|---|---|
| **1. Overmocking** | Mocking every dependency, including internal helper classes | Mock **only external boundaries** (email, payment API, clock); use real internal helpers |
| **2. Mocking Implementation Details** | Asserting internal calls (`repo.Save(...)`) instead of observable outcomes (`order.TotalPrice == 200`) | Verify public behavior and key external side effects so refactors stay green |
| **3. Mixed Responsibility** | Combining state verification and behavior verification in the same test | Split into focused tests: one for outcome, one for interaction |
| **4. Fragile Stub** | Returning unrealistic arbitrary values (e.g., empty strings, impossible negatives) | Stub realistic values matching real production contracts |
| **5. Overly Realistic Fake** | Re-implementing complex DB/query engines inside a fake | Keep fakes minimal (simple list, map, or cache); use integration tests with real DB for complex queries |
