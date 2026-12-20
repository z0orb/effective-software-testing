# TDD & Unit Testing Craft

Writing tests first to drive design, keeping unit tests fast and trustworthy,
and applying clean framework idioms.

---

## 1. Test-Driven Development (TDD)

Origin: Kent Beck, *Test-Driven Development: By Example* (2002).

### Traditional vs. TDD

| Aspect | Traditional | TDD |
|---|---|---|
| Order | Write code, then test | Write failing test, then write minimal code |
| Focus | Finishing features | Verifying required behavior from the start |
| Bug discovery | Late (testing phase) | Immediate (every small step) |
| Documentation | Separate / stale | Tests act as living documentation |

### Red–Green–Refactor Cycle (7 Steps)

1. Pick one small requirement.
2. **RED:** Write a test specifying **what** must happen (not how).
3. Run the test -> confirm it **fails for the right reason**.
4. **GREEN:** Write **minimal code** to make the test pass (no over-engineering).
5. Run all tests -> confirm **pass**.
6. **REFACTOR:** Clean up duplication, naming, and design **without changing behavior**.
7. Re-run all tests -> confirm everything stays green. Repeat for the next small step.

### Five Core Principles
1. **Fail First** (*fail fast, learn fast*)
2. **Minimal Implementation** (*YAGNI — only what the test requires*)
3. **Continuous Feedback** (run tests after every small edit)
4. **Refactoring as Discipline** (clean up only while green)
5. **Small Steps** (incremental, measurable progress)

### When TDD Fits vs. Limitations
- **Best fit:** Active CI/CD, business-logic-heavy modules, agile teams optimizing maintainability, public APIs/libraries with stable contracts.
- **Limitations:** Higher upfront discipline/time, weak fit for visual UI/UX exploration, risk of over-testing trivial getters/boilerplate.

### Five Common TDD Mistakes
1. Writing overly large tests all at once.
2. Skipping test re-execution after refactoring.
3. Unclear test naming.
4. Ignoring small failing tests.
5. Chasing code coverage numbers without checking assertion quality.

---

## 2. TDD as Design Feedback

> *"Tests are the first client of your code: if it is hard to use in a test, it
> will likely be hard to use everywhere else."*

| Test Smell | Likely Design Smell | Action |
|---|---|---|
| Very long test setup | Too many responsibilities (SRP violation) | Split class/method; introduce focused collaborators |
| Need many mocks | High coupling between components | Simplify boundaries; extract domain core from I/O |
| Wanting to test a `private` method | Hidden responsibility buried inside a class | Extract that responsibility into its own testable class |

---

## 3. F.I.R.S.T. & AAA

**F.I.R.S.T.:**
- **F — Fast:** Unit tests complete in milliseconds (`< 1 s`), no DB/FS/network.
- **I — Isolated / Independent:** Order-independent; no shared mutable state.
- **R — Repeatable:** Same result every run, every environment.
- **S — Self-validating:** Automated pass/fail with no manual inspection.
- **T — Timely:** Written before or alongside production code.

**AAA (Arrange–Act–Assert):**
- **Arrange:** Prepare initial state, inputs, and test doubles.
- **Act:** Execute the single action under test.
- **Assert:** Verify the exact expected outcome or interaction.

**Clean Test Rules:**
- **Naming:** `MethodName_Scenario_ExpectedResult` (e.g., `Divide_ByZero_ShouldThrowException`).
- **One focus per test:** Do not mix unrelated assertions in one test.
- **No control flow inside tests:** Avoid `if`, `for`, and `while`—use parameterized tests so every case is independent and clearly reported.
- **Test code is first-class code:** Keep it readable, modular, and maintained.

---

## 4. NUnit 4.6 Idiom Reference (C# / .NET)

Setup:
```bash
dotnet new nunit -o MyProject.Tests
dotnet add reference ../MyProject/MyProject.csproj
dotnet test
```

Key attributes & lifecycle:
- `[TestFixture]`: public test class container.
- `[Test]`: public test method (`void` or `async Task`).
- `[SetUp]` / `[TearDown]`: run **before/after every test** (fresh object init).
- `[OneTimeSetUp]` / `[OneTimeTearDown]`: run **once per fixture class** (expensive shared setup).
- `[TestCase(...)]`: parameterized test—each row runs as its own independent test instance.

**Always use the Constraint Model (`Assert.That`) in NUnit 4.6+, not the Classic Model (`Assert.AreEqual`):**

```csharp
[TestFixture]
public class CalculatorTests
{
    [TestCase(2, 3, 5)]
    [TestCase(-1, 1, 0)]
    [TestCase(0, 0, 0)]
    public void Add_VariousInputs_ReturnsExactSum(int a, int b, int expected)
    {
        var calc = new Calculator(); // Arrange
        int result = calc.Add(a, b); // Act
        Assert.That(result, Is.EqualTo(expected)); // Assert (Constraint Model)
    }

    [Test]
    public void Divide_ByZero_ThrowsDivideByZeroException()
    {
        var calc = new Calculator();
        Assert.Throws<DivideByZeroException>(() => calc.Divide(1, 0));
    }

    [Test]
    public void Process_ValidOrder_ReturnsCohesiveSummary()
    {
        var result = processor.Process(order);
        // Report all failures together for one cohesive scenario
        Assert.Multiple(() =>
        {
            Assert.That(result.Sum, Is.EqualTo(5));
            Assert.That(result.IsValid, Is.True);
            Assert.That(result.Errors, Is.Empty);
        });
    }
}
```

---

## 5. Cross-Language Idiom Cheat Sheet

| Concern | NUnit 4 (C#) | JUnit 5 (Java) | PyTest (Python) | Go (`testing`) | Jest / Vitest (JS/TS) |
|---|---|---|---|---|---|
| Equality | `Assert.That(actual, Is.EqualTo(expected))` | `assertEquals(expected, actual)` | `assert actual == expected` | `if got != want { t.Fatalf(...) }` | `expect(actual).toBe(expected)` |
| Exception / Error | `Assert.Throws<Ex>(() => act())` | `assertThrows(Ex.class, () -> act())` | `with pytest.raises(Ex): act()` | `if !errors.Is(err, target) { ... }` | `expect(() => act()).toThrow(Ex)` |
| Parameterized | `[TestCase(...)]` | `@ParameterizedTest` + `@CsvSource` | `@pytest.mark.parametrize(...)` | Table-driven `[]struct` + `t.Run` | `test.each([...])(...)` |
| Multi-assertion | `Assert.Multiple(() => { ... })` | `assertAll(() -> ...)` | Separate checks / `pytest-check` | `t.Errorf` per field | `expect.soft(...)` |
| Per-test setup | `[SetUp]` | `@BeforeEach` | Fixture function | Helper in `Test*` | `beforeEach(...)` |
