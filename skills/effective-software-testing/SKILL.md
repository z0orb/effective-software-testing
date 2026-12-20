---
name: effective-software-testing
description: >-
  Systematic, specification-driven software testing workflow that prevents
  tautological tests. Use when writing unit or integration tests, practicing
  TDD, designing contracts and testable code, adding regression tests for bugs,
  or auditing existing tests for tautologies, weak assertions, or overmocking.
---

# Effective Software Testing

A disciplined workflow for writing tests that genuinely detect faults instead of
confirming the author's assumptions about an implementation.

## Core Rule

**The specification or contract is the test oracle—never the current implementation.**
If a test would still pass after inverting an operator, shifting a boundary by 1,
or skipping a guard clause, the test is weak or tautological.

---

## Step 0: Choose Test Level & Risk Scope

Match the test level to what needs verification (Testing Pyramid):

| Level | Target | Speed & Scope |
|---|---|---|
| **Unit** | Business rules, domain calculations, contracts, single units | `< 1 s`, no DB/network/filesystem |
| **Integration** | Module boundaries, DB queries/schemas, APIs, brokers, auth | Isolated env (Docker/TestContainers/WireMock) |
| **System / E2E** | Main and risky end-to-end user flows | Fewest, highest cost |
| **Acceptance / Exploratory** | User fitness and business validity | Stakeholder-driven |

Apply ISTQB risk discipline:
- Exhaustive testing is impossible; prioritize critical domain logic and
  defect-clustered areas (Pareto 80/20 rule).
- High code coverage does not guarantee correctness, and passing tests do not
  prove a feature meets user needs (*Absence of Errors Fallacy*).

See [01-foundations-and-anti-tautology.md](./references/01-foundations-and-anti-tautology.md).

---

## Step 1: Establish an Independent Oracle (Anti-Tautology Protocol)

Before writing a single assertion:

1. Read the **requirement, contract, or API specification** first.
2. State concrete `(input, initial state) -> expected output / final state / error`
   pairs derived from domain rules or hand calculation.
3. **For new features or bug fixes (TDD RED):** Write the test before changing
   production code. Run it and confirm it **fails for the right reason**.
4. **When retrofitting tests onto existing code (Mutation Check):** For each
   test, ask: *"What single small mutation (`>` to `>=`, `+` to `-`, removing a
   guard, returning wrong constant) would break this behavior, and would this
   test fail?"* If not, tighten the oracle.

Reject these tautology patterns immediately:
- Mirroring production formulas inside the test's expected calculation.
- Reflexive or constant assertions (`Assert.That(x, Is.EqualTo(x))`, `expect(true).toBe(true)`).
- Weak-only post-conditions (`result != null`, `balance >= 0`) when an exact value is defined.
- Verifying a mock returns what the test just told it to return.
- Calling a function solely to raise line coverage with no behavioral assertion.
- Swallowing exceptions with empty `catch {}` or `except: pass`.

---

## Step 2: Derive Black-Box Cases from Specification & Contracts

Select techniques based on the input shape and rule structure:

| Input / Rule Shape | Technique to Apply | Key Test Points |
|---|---|---|
| Input classes / categories | **Equivalence Partitioning (EP)** | 1 representative per valid and invalid class |
| Numeric ranges, lengths, dates, counts | **Boundary Value Analysis (BVA)** | `min - 1`, `min`, nominal, `max`, `max + 1` |
| Multi-condition business rules / policies | **Decision Table Testing** | Simplify $2^n$ rules; 1 case per unique rule |
| Lifecycle / workflow / sequence-dependent | **State Transition Testing** | Every state, valid transition, AND invalid transition |
| Actor-system end-to-end flows | **Use Case Testing** | Basic, alternative, and exception flows |
| Stateful domain operations | **Design by Contract (DbC)** | Pre-conditions, exact post-conditions (`oldState`), failure contracts (exception + unchanged state), invariants across sequences |

Also verify LSP compatibility whenever subclassing or implementing an interface:
- Do **not** strengthen pre-conditions.
- Do **not** weaken post-conditions.
- **Preserve** class invariants.

See [02-specification-based-testing.md](./references/02-specification-based-testing.md)
and [04-design-by-contract-and-lsp.md](./references/04-design-by-contract-and-lsp.md).

---

## Step 3: Augment with Structural & Mutation Analysis

Only **after** black-box and contract tests are written, inspect the code:

1. Check **branch/decision coverage** and **atomic conditions** for missed `if`/`else` paths.
2. Check **loop coverage** for `0`, `1`, and `> 1` iterations.
3. Check **data-flow (`def-use`)** paths for uninitialized, unused, or improperly overwritten values.
4. Look for **unreachable / shadowed branches** (e.g., `> 200_000` placed after `> 100_000`): all tests can stay green while branch coverage drops.
5. Run or reason through **mutation testing** ($\text{Score} = \text{Killed} / \text{Total} \times 100$) on critical domain modules to catch surviving mutants.

Prioritize coverage on critical domain code rather than chasing 100% blindly across trivial glue or UI code.

See [03-structural-and-mutation-testing.md](./references/03-structural-and-mutation-testing.md).

---

## Step 4: Isolate External Boundaries Properly

Make units **controllable** (inputs, initial state, dependencies) and
**observable** (return values, state changes, external interactions).

1. Eliminate hidden inputs by injecting seams via constructor/parameters:
   - Time (`DateTime.Now` / `time.Now`) -> `IClock`
   - Randomness (`Random` / `Math.random`) -> `IRandom`
   - Static I/O (`File.ReadAllText`) -> `IFileReader`
   - Global/Singleton config -> `IConfig`
2. Choose the **simplest** Meszaros test double:
   - Scenario does not use the dependency -> **Dummy**
   - Verify **state/outcome**, fixed return enough -> **Stub**
   - Verify **state/outcome**, lightweight stateful behavior needed -> **Fake**
   - Verify **interaction/behavior**, simple recording enough -> **Spy**
   - Verify **interaction/behavior**, strict call count/order/args required -> **Mock**
3. Never mock internal helper classes; never verify implementation details; never mix state verification and behavior verification in the same test.
4. Treat test pain as **design feedback**:
   - Long setup -> too many responsibilities (SRP violation).
   - Many mocks -> high coupling.
   - Desire to test a `private` method -> hidden responsibility worth extracting.

See [05-test-doubles-and-testability.md](./references/05-test-doubles-and-testability.md).

---

## Step 5: Craft Clean, Logic-Free Test Code

- Apply **FIRST**: Fast, Isolated, Repeatable, Self-validating, Timely.
- Structure every test with **AAA**: Arrange, Act, Assert.
- Name tests descriptively: `MethodName_Scenario_ExpectedResult`.
- Keep **one scenario / focus per test**. Use multi-assertion blocks (e.g., NUnit `Assert.Multiple`) only for cohesive properties of a single result.
- **No control flow (`if`, `for`, `while`) inside tests**—use parameterized tests (`[TestCase]`, `@ParameterizedTest`, `@pytest.mark.parametrize`, table-driven `t.Run`, `test.each`).
- In **NUnit 4.6+**, always use the Constraint Model (`Assert.That(actual, Is.EqualTo(expected))`), never the Classic Model (`Assert.AreEqual`).

See [06-tdd-and-unit-testing-craft.md](./references/06-tdd-and-unit-testing-craft.md).

---

## Step 6: Integration Testing at Module & Service Boundaries

When testing two or more modules together:

1. Target the 5 classic integration defect classes: data format mismatch,
   unsynchronized API contract changes, DB schema mismatch, cross-module
   business-logic drift, and race conditions / shared state.
2. Integrate **incrementally** (Top-Down with stubs, Bottom-Up with drivers, or
   Hybrid/Sandwich)—avoid unplanned Big-Bang testing.
3. Wire real internal modules together; use doubles or virtualization
   (WireMock) **only** for hard-to-control external third-party systems.
4. Use isolated, reproducible environments (Docker / TestContainers) and always
   cover failure paths (timeouts, retries, schema rejection, state preservation).

See [07-integration-testing.md](./references/07-integration-testing.md).

---

## Step 7: Mandatory Anti-Tautology Self-Audit

Before declaring testing complete, verify every item:

- [ ] Every expected value came from the spec, contract, or independent math—not by copying implementation logic.
- [ ] Every new/fixed behavior failed first (TDD RED) OR passed a mutation check (a small fault flips the test red).
- [ ] Post-conditions assert exact outcomes; rejected-input tests assert both the exact error/exception AND unchanged state.
- [ ] Valid partitions, invalid partitions, boundaries (`min-1`, `min`, `max`, `max+1`), and invalid transitions are covered where applicable.
- [ ] No reflexive/constant assertions, empty `catch` blocks, or assertion-less tests exist.
- [ ] Test doubles follow the simplicity hierarchy; no internal helpers are mocked; state and behavior verification are separated.
- [ ] Tests contain no hidden non-determinism (clock/random/global state) and no `if`/`for`/`while` logic.
- [ ] The relevant test suite was executed **after the final edit**, and all results are accounted for.
