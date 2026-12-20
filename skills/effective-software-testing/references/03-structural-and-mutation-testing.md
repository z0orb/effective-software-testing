# Structural (White-Box) & Mutation Testing

Inspect internal control flow, data flow, and fault sensitivity **after**
specification-based tests are written.

**Core Assumption:** *"If a part of code is never executed, it has never been tested."*
**Core Caveat:** *"100% coverage does not guarantee zero bugs—coverage only
measures execution, never logical correctness."*

---

## 1. Control Flow Graph (CFG)

A directed graph representing program control logic:
- **Node:** Statement or basic block.
- **Edge:** Control transfer between statements.
- **Entry / Exit Nodes:** Start and end points.

**Structural Defects Exposed:**
- Dead code (never executed)
- Unreachable paths
- Uninitialized variables
- Conditions that never evaluate to both `true` and `false`
- Infinite loops

---

## 2. Four Main Structural Techniques

| Technique | Focus | Primary Goal |
|---|---|---|
| **1. Control Flow Testing** | CFG statements, branches, independent paths | Execute every statement, `true`/`false` branch, and key path |
| **2. Data Flow Testing** | Variable `def` (definition) and `use` pairs | Catch uninitialized reads, unused definitions, wrong overwrites |
| **3. Slice-Based Testing** | Subset of statements affecting a target variable | Isolate relevant statements (static vs. dynamic slices) |
| **4. Mutation Testing** | Synthetic syntactic faults (*mutants*) | Measure whether the test suite actually detects faults |

### Data Flow Testing (`def-use`)
1. Identify where each variable is defined (`def`) and read (`use`).
2. Form `(def, use)` pairs along execution paths.
3. Ensure each `def-use` pair is exercised by at least one test case.

### Slice-Based Testing
- **Static slice:** Statements that *may* affect variable `z` across all paths.
- **Dynamic slice:** Statements that *did* affect variable `z` for a specific runtime input.

### Mutation Testing
1. Introduce a small syntactic fault (mutant), e.g., `>` -> `>=`, `+` -> `-`, remove a guard.
2. Run the entire test suite against the mutant:
   - **Mutant Killed:** At least one test fails (good—suite detects the fault).
   - **Mutant Survived:** All tests still pass (gap—missing or weak assertion).
3. Calculate:

$$\text{Mutation Score (\%)} = \frac{\text{Mutants Killed}}{\text{Total Mutants}} \times 100$$

---

## 3. Six Code Coverage Metrics & Formulas

| Metric | What It Measures | Goal |
|---|---|---|
| **Statement Coverage** | Individual statements executed | Every statement >= 1 time |
| **Branch (Decision) Coverage** | `true` / `false` outcomes of each decision | Every branch outcome >= 1 time |
| **Condition Coverage** | Atomic sub-conditions in compound booleans (`A && B`) | Each atomic condition `T` and `F` |
| **Path Coverage** | Complete branch combinations through CFG | Key independent paths (beware path explosion) |
| **Function Coverage** | Functions / methods invoked | Every function >= 1 time |
| **Loop Coverage** | Loop iteration counts | `0`, `1`, and `> 1` iterations |

Formulas:

$$\text{Statement Coverage (\%)} = \frac{\text{Executed Statements}}{\text{Total Statements}} \times 100$$

$$\text{Branch Coverage (\%)} = \frac{\text{Tested Branches}}{\text{Total Branches}} \times 100$$

$$\text{Path Coverage (\%)} = \frac{\text{Tested Execution Paths}}{\text{Total Paths}} \times 100$$

---

## 4. Classic Unreachable-Branch Case Study (`DiscountCalculator`)

Consider adding a new rule *"Member with `total > 200,000` gets 20% discount"*
at the wrong position:

```csharp
public double Calculate(double total, bool isMember)
{
    if (total < 0) throw new ArgumentException("Invalid total");
    if (total > 100000 && isMember)
        return total * 0.10;
    else if (total > 100000)
        return total * 0.05;
    else if (total > 200000 && isMember) // UNREACHABLE: shadowed by > 100000
        return total * 0.20;
    else
        return 0;
}
```

- All 4 original tests still **pass** (`4/4 green`).
- Running coverage exposes the defect: Line drops from `100%` to `90%`, Branch
  drops from `100%` to `87.5%`.
- Coverage is a **risk indicator** that reveals dead/shadowed branches and
  missed `else` paths.

**Coverlet CLI (.NET):**
```bash
dotnet test /p:CollectCoverage=true \
  /p:CoverletOutput=TestResults/ \
  /p:CoverletOutputFormat=cobertura
```

---

## 5. Limitations & Pragmatic Rules

| Limitation | Impact |
|---|---|
| **Path explosion** | Nested loops/branches make full path coverage impossible |
| **Misses requirement bugs** | Structurally covered code can still implement the wrong spec |
| **Sensitivity to edits** | Refactors shift coverage percentages |
| **No output quality check** | Executing a line does not verify the output value |
| **Deceptive high coverage** | Tests with missing/weak assertions inflate coverage without finding bugs |
| **Mutation testing cost** | Running full suites per mutant is compute-heavy; scope to critical domain logic |

**Pragmatic Rule:** Do not chase 100% coverage blindly across trivial glue or UI
layers. Prioritize thorough branch, condition, and mutation coverage on
**critical domain logic**.

> *"High coverage doesn't guarantee zero bugs, but low coverage guarantees high risk."*
