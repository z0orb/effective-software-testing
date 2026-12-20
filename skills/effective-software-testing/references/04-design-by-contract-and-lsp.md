# Design by Contract (DbC) & Liskov Substitution Principle

Explicit contracts remove ambiguity between caller and method provider, prevent
invalid states, and give tests an **exact oracle**.

---

## 1. Three Contract Components

| Component | Question Answered | When Checked | Example (`CampusWallet.Pay(amount)`) |
|---|---|---|---|
| **Pre-condition** | What must be true **before** calling? | Entry (parameters + object state) | `amount > 0` and `amount <= Balance` |
| **Post-condition** | What is guaranteed **after** normal completion? | Exit (relative to `oldState`) | `Balance == oldBalance - amount` |
| **Invariant** | What is **always** true for the object? | After construction and at public operation boundaries | `Balance >= 0` |

### Exact vs. Too-Weak Post-Conditions
- **Too weak:** `Balance >= 0`. If initial balance is `50,000` and `Pay(20,000)`
  mistakenly sets balance to `0`, `Balance >= 0` still passes—bug missed.
- **Exact:** `Balance == oldBalance - amount`. Directly detects calculation errors.

### Failure (Rejection) Contract
Always specify what happens when a pre-condition is violated:
1. Which **exact exception / error type** is thrown or returned.
2. That **object state does not change** (atomicity on rejection).

```csharp
Assert.Throws<InvalidOperationException>(() => wallet.Pay(50_001m));
Assert.That(wallet.Balance, Is.EqualTo(50_000m)); // state unchanged
```

### Invariant Rules & Encapsulation
- An invariant may temporarily break *inside* an unfinished private helper or
  mid-method step, as long as it is restored before the public operation returns.
- Never expose public setters on invariant-protected state:
  ```csharp
  // BAD: callers can violate Balance >= 0 directly
  public decimal Balance { get; set; }

  // GOOD: mutations must flow through contract-enforcing operations
  public decimal Balance { get; private set; }
  ```

---

## 2. Enforcing Contracts in Production vs. Tests

```csharp
public void Pay(decimal amount)
{
    // Pre-conditions: guard clauses with explicit exceptions
    if (amount <= 0) throw new ArgumentOutOfRangeException(nameof(amount));
    if (amount > Balance) throw new InvalidOperationException("Insufficient balance");

    var oldBalance = Balance;
    Balance -= amount;

    // Post-condition & invariant: Debug.Assert (Debug builds only)
    Debug.Assert(Balance == oldBalance - amount);
    Debug.Assert(Balance >= 0);
}
```

- **Pre-conditions:** Runtime guard clauses throwing explicit exceptions
  (`ArgumentOutOfRangeException` for invalid parameter values,
  `InvalidOperationException` for invalid object state).
- **Post-conditions & invariants (production):** `Debug.Assert` (debug builds).
- **Test assertions (`Assert.That`, etc.):** Strictly in test projects only.
- **UI/Form Validation != Domain Contract:** Form validation improves UX, but it
  does not protect domain objects called by APIs, background jobs, or tests.
  Always enforce domain contracts inside the domain layer.

---

## 3. Contract Change Compatibility Matrix

When requirements change a contract, review impact on **callers, implementation,
documentation, and tests**:

| Change | Example | Impact on Existing Callers |
|---|---|---|
| **Pre-condition weakened** | Accepts more inputs | Generally **safe** |
| **Pre-condition strengthened** | Min `10,000` (previously valid `5,000` rejected) | **Breaking / risky** |
| **Post-condition strengthened** | Gives stronger guarantees | Generally **safe** |
| **Post-condition weakened** | Hidden `1,000` fee breaks `Balance == oldBalance - amount` | **Breaking / risky** |

Evaluate changes against the **entire promised behavior**, not a single scenario.

---

## 4. Liskov Substitution Principle (LSP) via Contracts

A subclass or interface implementation must be substitutable for its base type
without breaking the contract callers rely on.

| Contract Element | Rule for Subtype / Implementation | Why |
|---|---|---|
| **Pre-condition** | **Must NOT be strengthened** (same or weaker) | Callers only satisfy base pre-conditions |
| **Post-condition** | **Must NOT be weakened** (same or stronger) | Callers rely on base guarantees |
| **Invariant** | **Must be preserved** | Base-typed code assumes invariants always hold |

**Double LSP Violation Example:**
```csharp
public class PremiumWallet : CampusWallet
{
    public override void Pay(decimal amount)
    {
        if (amount < 10_000m)              // VIOLATION 1: strengthened pre-condition
            throw new ArgumentException();
        base.Pay(amount + 1_000m);         // VIOLATION 2: weakened post-condition (hidden fee)
    }
}
```

---

## 5. Contract-to-Test Derivation Matrix

| Contract Element | How to Test | Example (`CampusWallet.Pay`, balance `50,000`) |
|---|---|---|
| **Pre-condition** | Partitions + boundary values (`min-1`, `min`, `max`, `max+1`) | Partitions: `<= 0`, `1..Balance`, `> Balance`. Boundaries: `-1`, `0`, `1`, `50_000`, `50_001` |
| **Post-condition** | Exact assertions on return value & state changes | `50_000 - 20_000 == 30_000`; `50_000 - 50_000 == 0` |
| **Failure Contract** | Exact exception type **AND** unchanged state | `Pay(0)` / `Pay(-1)` throws `ArgumentOutOfRangeException`, balance remains `50_000` |
| **Invariant** | Assert invariant across multi-step operation sequences | `TopUp(30_000)` -> `Pay(10_000)` -> `Pay(20_000)`: verify exact balance and `>= 0` after each step |

```csharp
[TestCase(50_000, 20_000, 30_000)]
[TestCase(50_000, 50_000, 0)]
public void Pay_ValidAmount_ReducesBalanceExactly(
    decimal initial, decimal amount, decimal expected)
{
    var wallet = new CampusWallet(initial);
    wallet.Pay(amount);
    Assert.That(wallet.Balance, Is.EqualTo(expected));
}

[TestCase(0)]
[TestCase(-1)]
public void Pay_NotPositive_ThrowsAndPreservesBalance(decimal amount)
{
    var wallet = new CampusWallet(50_000);
    Assert.Throws<ArgumentOutOfRangeException>(() => wallet.Pay(amount));
    Assert.That(wallet.Balance, Is.EqualTo(50_000));
}
```
