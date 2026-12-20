# Foundations & Anti-Tautology

Core terminology, principles, lifecycle, and the catalog of tautological test
patterns to eliminate.

---

## 1. Verification vs. Validation

| Aspect | Verification | Validation |
|---|---|---|
| Core question | "Are we building the product right?" | "Are we building the right product?" |
| Focus | Conformance to design, specification, and process | Fitness for actual user needs and real-world use |
| Example | Spec says "addition", code uses `a - b` -> verification fails | `add(2, 3)` returns `-1` instead of `5` -> validation fails |

**Absence of Errors Fallacy:** Software with zero crashing bugs is still a
failure if it does not satisfy the user's real requirement.

---

## 2. Error -> Fault -> Defect/Bug -> Failure

```text
Error (human mistake)
  -> Fault (static defect inside code)
    -> Defect / Bug (actual != expected during testing)
      -> Failure (observable deviation experienced by user)
```

- **Error:** Human mistake when interpreting requirements, designing, or coding.
- **Fault:** Static flaw residing in code, whether executed or not.
- **Defect / Bug:** Observed discrepancy between actual and expected output
  (*bug* is the informal industry term).
- **Failure:** External system behavior deviating from specification.

**Fault-to-Failure Condition:** A fault does **not** automatically cause a
failure. A failure occurs only when all three hold:
1. The fault is **executed**.
2. It **propagates** into an incorrect internal state.
3. That corrupted state reaches an **observable output**.

Good assertions increase observability so hidden faults become visible failures
during testing instead of production.

**Testing vs. Debugging:**
- **Testing:** Finding defects/bugs.
- **Debugging:** Diagnosing and fixing them.

---

## 3. ISTQB 7 Fundamental Principles

1. **Testing shows the presence of defects, not their absence.** Passing tests
   never prove "zero defects."
2. **Exhaustive testing is impossible.** Prioritize with risk-based testing and
   structured selection techniques (EP, BVA, Decision Tables, State Transitions).
3. **Early testing saves cost.** Defects caught at requirements/design/coding
   cost orders of magnitude less than defects caught in production (*shift-left*).
4. **Defect clustering (Pareto 80/20).** Most defects concentrate in a small
   fraction of modules—test risky, complex areas deeper.
5. **Pesticide paradox.** Repeating the exact same test cases stops uncovering
   new bugs. Expand scenarios when requirements or risks change.
6. **Testing is context-dependent.** Safety-critical software, web apps, APIs,
   and games require different rigor, coverage, and tooling.
7. **Absence of errors fallacy.** Bug-free software that solves the wrong problem
   is still useless.

---

## 4. Testing Pyramid & Effective Testing Framework

```text
         /  Manual / Acceptance  \       Exploratory, business fitness
        /     System / E2E        \      Main & risky end-to-end flows
       /    Integration tests      \     External services, DB, APIs
      /_________Unit tests__________\    Business rules (fast, numerous)
```

Moving upward increases **complexity, execution time, and cost**, and shifts
focus from technical behavior to end-user needs.

**Effective Testing Workflow (Aniche):**
1. Requirement analysis from the feature being built.
2. Testing to guide development: **TDD**, **Design for Testability**, **Design by Contract**.
3. Produce both modular units and an automated test suite with high test code quality.
4. Apply systematic testing:
   - *Unit level:* Specification, boundary, structural, property-based testing, test doubles.
   - *Larger tests:* Integration and system testing.
   - *Test-suite evaluation:* Mutation testing.

---

## 5. STLC (Software Testing Life Cycle)

1. **Requirement Analysis** -> testable requirements (flag ambiguous specs).
2. **Test Planning** -> strategy, scope, tools, entry/exit criteria.
3. **Test Case Design** -> scenarios, inputs, steps, expected results, test data.
4. **Test Environment Setup** -> production-like isolated environment.
5. **Test Execution** -> run tests, compare actual vs. expected, log results.
6. **Defect Reporting** -> ID, reproduction steps, expected vs. actual, logs.
7. **Test Closure** -> verify exit criteria, critical bugs resolved, lessons learned.

---

## 6. Tautological Test Catalog

A **tautological test** verifies the author's own code or reasoning rather than
an independent specification. It stays green even when the underlying behavior is
broken.

### Pattern 1: Implementation-Mirroring Oracle
Copying the production formula into the test to compute `expected`.

```csharp
// BAD: mirrors production formula (if 0.10m is wrong, both agree)
var expected = total * 0.10m;
Assert.That(calc.CalculateDiscount(total, isMember: true), Is.EqualTo(expected));

// GOOD: independent oracle derived from spec (10% of 120,000 = 12,000)
Assert.That(calc.CalculateDiscount(120_000m, isMember: true), Is.EqualTo(12_000m));
```

### Pattern 2: Constant or Reflexive Assertion
Comparing a value to itself or asserting a constant literal.

```csharp
// BAD
Assert.That(result, Is.EqualTo(result));
Assert.That(true, Is.True);
```

### Pattern 3: Weak Post-Condition Rubber Stamp
Checking only existence or a broad inequality when the spec defines an exact value.

```csharp
// BAD: passes even if Pay(20_000) drains balance to 0
wallet.Pay(20_000m);
Assert.That(wallet.Balance, Is.GreaterThanOrEqualTo(0m));

// GOOD: exact post-condition derived from contract
var oldBalance = wallet.Balance; // 50,000
wallet.Pay(20_000m);
Assert.That(wallet.Balance, Is.EqualTo(oldBalance - 20_000m)); // 30,000
```

### Pattern 4: Mock-Testing-Itself
Stubbing a return value and asserting that the mock returned it, or asserting
internal calls that merely parrot the implementation body.

```csharp
// BAD: tests the mocking library, not business logic
mockRepo.Setup(r => r.GetPrice("SKU")).Returns(100m);
Assert.That(mockRepo.Object.GetPrice("SKU"), Is.EqualTo(100m));
```

### Pattern 5: Execution-Only Coverage Padding
Calling a function solely to hit lines with no behavioral assertion (or swallowing
exceptions with empty `catch {}` / `except: pass`).

```python
# BAD: executes code, asserts nothing
def test_process_order():
    service.process(order)
```

### Pattern 6: Logic-Duplicating Loop in Test
Embedding `if`/`for`/`while` branches inside a test to calculate expected values
recreates the same bug-prone logic inside the test itself. Use explicit
parameterized cases (`[TestCase]`, `@pytest.mark.parametrize`, table-driven
`t.Run`, `test.each`) instead.

---

## 7. Sources

- Ammann, P., & Offutt, J. (2017). *Introduction to Software Testing*. Cambridge University Press.
- Aniche, M. (2022). *Effective Software Testing*. Manning Publications.
- Dennis, A., et al. (2012). *System Analysis and Design* (5th ed.). Wiley.
