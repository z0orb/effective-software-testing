# Effective Software Testing Rules

Follow these six laws whenever writing, editing, or reviewing automated tests:

1. **Specification is the oracle, never the implementation.** Derive expected outputs from requirements, contracts, domain math, or explicit user rules. Never mirror the implementation's formulas, branches, or bugs into the test's expected value.
2. **Prove fault detection.** For new behavior or bug fixes, write a failing test first (TDD RED) and verify it fails for the right reason. When retrofitting tests onto existing code, confirm mentally or with a quick mutation check (flipping an operator, boundary, or guard) that breaking the target behavior causes the test to fail.
3. **Assert exact post-conditions and failure contracts.** Do not rely on weak-only assertions (`!= null`, `>= 0`, `DoesNotThrow`, `toBeDefined`) when exact results are known. On rejected or invalid input, assert both the exact error/exception type AND that object state remained unchanged.
4. **Cover partitions, boundaries, decisions, and states before chasing coverage.** Apply Equivalence Partitioning, Boundary Value Analysis (`min-1`, `min`, nominal, `max`, `max+1`), Decision Tables, and State Transitions (including invalid transitions) before checking statement or branch coverage. High coverage without strong assertions is deceptive.
5. **Pick the simplest test double.** Follow `Dummy < Stub < Fake` for state verification and `Spy < Mock` for behavior verification. Never mock internal helper classes, never assert internal implementation details, and never mix state verification and behavior verification inside the same test.
6. **Keep tests deterministic, isolated, and logic-free.** Follow FIRST and AAA. Replace hidden inputs (system clock, randomness, static file I/O, global singletons) with injected seams. Replace `if`/`for`/`while` control flow in tests with parameterized test cases. Re-run the relevant test command after every edit or refactor.
