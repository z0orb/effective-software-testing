# Specification-Based (Black-Box) Testing

Derive test cases from **functional specifications** without relying on source
code structure. The specification is the single source of truth:
*"A system is correct if it behaves as specified."*

---

## 1. Specification-Based vs. Structure-Based

| Approach | Basis | Code Access | Focus | Strengths | Blind Spot |
|---|---|---|---|---|---|
| **Specification-based** | Requirements, use cases, decision tables, state machines | No (black-box) | **What** the system should do (*doing the right thing*) | Detects **missing functionality**, spec ambiguity, and contract mismatches; enables pre-code tests and traceability | Cannot detect unmentioned implementation defects; depends on spec quality |
| **Structure-based** | Source code / control logic | Yes (white-box) | **How** the system works (*doing it right*) | Exposes dead code, missed branches, and untested paths | Misses features that were **never implemented** |

Always start with specification-based testing, then augment with structural testing.

---

## 2. Five Core Techniques

### 2.1 Equivalence Partitioning (EP)

Divide the input domain into classes (**partitions**) expected to behave
similarly. Test one representative value per valid and invalid class.

**5-Step Process:**
1. Identify each input domain from the specification.
2. Split each domain into **valid** and **invalid** equivalence classes.
3. Choose one representative value per class.
4. Build test cases from the representatives.
5. Verify actual output against expected specification behavior.

**Example — Age `18–60`:**
- Valid (`18 <= age <= 60`): `30` -> Accepted
- Invalid (`age < 18`): `15` -> Rejected
- Invalid (`age > 60`): `75` -> Rejected
*(3 cases cover the domain logic instead of 43 brute-force tests.)*

**Example — Password `8–16` alphanumeric characters:**
- Valid (`8–16` alphanumeric): `"Batavia123"` -> Accepted
- Invalid (`< 8` chars): `"abc12"` -> Rejected
- Invalid (`> 16` chars): `"abcdefgh123456789"` (17 chars) -> Rejected
- Invalid (contains symbol): `"abc@1234"` -> Rejected

---

### 2.2 Boundary Value Analysis (BVA)

Defects cluster at the **edges** between partitions (e.g., off-by-one `<` vs. `<=`).

**Core Rule:** For every ordered range `[min, max]` (numbers, dates, string
lengths, collection counts), test:
- `min - 1` (invalid, just below lower bound)
- `min` (valid, exact lower bound)
- nominal middle value (optional, valid)
- `max` (valid, exact upper bound)
- `max + 1` (invalid, just above upper bound)

**5-Step Process:**
1. Identify ordered input domains from the spec.
2. Identify exact lower (`min`) and upper (`max`) bounds.
3. Compute exact boundary and `±1` adjacent values.
4. Write test cases for all valid and invalid boundaries.
5. Run and assert exact acceptance/rejection behavior.

**4 BVA Variants:**

| Variant | Description | Example |
|---|---|---|
| **Single Input BVA** | Test boundaries of one variable | Age `17, 18, 35, 60, 61` |
| **Multiple Input BVA** | Test >1 variable with ranges | Age `18–60` and Salary `3–15M` |
| **Robustness BVA** | Extend beyond extreme outside bounds | Include `min - 2` and `max + 2` |
| **Worst-Case BVA** | Combine boundary values across all variables | High-risk multi-input rules |

**EP + BVA Together:** EP chooses representatives inside each class; BVA hammers
the transitions between classes.

---

### 2.3 Decision Table Testing (DT)

Map combinations of boolean **conditions** to resulting **actions (rules)**.
Ideal for policy logic and multi-branch business rules.

**4 Parts:**
1. **Condition Stub:** List of conditions affecting the outcome.
2. **Action Stub:** List of possible actions/outcomes.
3. **Condition Entries:** `Y`/`N` (`TRUE`/`FALSE`) values per rule column.
4. **Action Entries:** Triggered action(s) per rule column.

**7-Step Process:**
1. Identify all conditions and expected outcomes.
2. Use requirements/use cases as the source.
3. Enumerate logical condition combinations.
4. Formula: $2^n$ total rules for $n$ binary conditions.
5. Fill the expected action for each combination.
6. **Simplify:** remove impossible combinations and collapse don't-care rules that
   always yield the same action.
7. Write one test case per unique rule.

**Example — ATM Withdrawal ($n = 3 \Rightarrow 2^3 = 8$ rules):**
- `Card valid = Y`, `PIN correct = Y`, `Balance sufficient = Y` -> **Allow withdrawal**.
- All other 7 combinations -> **Deny withdrawal**.
*(Simplification: if `Card valid = N`, PIN and balance are don't-care.)*

---

### 2.4 State Transition Testing (STT)

Test systems whose behavior depends on **current state + event sequence**.

**5 Components:**
- **State:** e.g., `LoggedOut`, `LoggedIn`, `Locked`
- **Event/Input:** Trigger (e.g., `LoginValid`, `LoginFailed3x`, `Logout`, `ResetPassword`)
- **Transition:** `FromState + Event -> ToState`
- **Action/Output:** Observable result (e.g., show home, show error)
- **Invalid Transition:** Disallowed event in current state (e.g., `Login` while `LoggedIn`)

**4 Coverage Levels:**
1. **State Coverage:** Visit every state at least once.
2. **Transition Coverage:** Execute every valid transition at least once.
3. **Transition Pair Coverage:** Execute pairs of consecutive transitions (catches ordering bugs).
4. **Path Coverage:** Cover full state sequences.

**5-Step Process:**
1. Identify all states and transitions from requirements/diagrams.
2. Build a state transition table or diagram.
3. Identify triggering inputs/events.
4. Write test cases for **every state**, **every valid transition**, AND **every invalid transition**.
5. Execute and verify both resulting state and action/error.

**Example — Authentication:**
- `LoggedOut` + `LoginValid` -> `LoggedIn`
- `LoggedOut` + `LoginFailed3x` -> `Locked` (`"Account locked"`)
- `Locked` + `ResetPassword` -> `LoggedOut`
- `LoggedIn` + `Logout` -> `LoggedOut`
- **Invalid:** `LoggedIn` + `LoginAgain` -> error (`"Already logged in"`), state stays `LoggedIn`

---

### 2.5 Use Case Testing (UCT)

Derive end-to-end scenarios from actor-system interactions.

**Components:** Use Case Name, Actor, Precondition, Postcondition, plus:
- **Basic (Main) Flow:** Happy path to success.
- **Alternative Flow:** Valid alternate path (e.g., OAuth login).
- **Exception Flow:** Error path (e.g., wrong password -> error message).

**5-Step Process:**
1. Identify actors and main use cases from requirements.
2. Analyze basic, alternative, and exception flows.
3. Record preconditions and postconditions.
4. Write at least one test case per flow.
5. Verify against expected business outcomes.

---

## 3. Specification-Based Coverage Criteria

| Criterion | Element Covered | 100% Condition |
|---|---|---|
| **Equivalence Class Coverage** | Input partitions | Every valid and invalid class tested >= 1 time |
| **Boundary Value Coverage** | Partition edges | Lower/upper `min`, `max`, `min-1`, `max+1` tested |
| **Decision (Rule) Coverage** | Decision table rules | Every unique rule tested >= 1 time |
| **State Transition Coverage** | States & transitions | All states, valid transitions, and invalid transitions tested |

**Limitation Reminder:** Specification-based testing cannot verify code behavior
that is absent from the spec, nor non-functional qualities (latency, security).
Combine it with contract checks and structural testing.
