# effective-software-testing

A reusable software testing skill, rule set, and anti-tautology lifecycle hook
bundle grounded in systematic software testing principles: specification-based
testing, Design by Contract, LSP, structural & mutation testing, test doubles,
TDD, and integration testing.

Designed to prevent tautological tests that merely confirm an author's own
implementation logic instead of independently verifying required behavior.

---

## What Is Included

| Path | Purpose |
|---|---|
| `plugin.json` | Plugin manifest for global or workspace installation |
| `rules/AGENTS.md` | Six non-negotiable anti-tautology testing laws |
| `skills/effective-software-testing/SKILL.md` | 8-step operational testing workflow |
| `skills/effective-software-testing/references/` | Seven detailed testing reference modules |
| `hooks.json` & `hooks/` | Four zero-dependency Node.js lifecycle guardrail hooks |
| `tests/hooks.test.mjs` | Automated unit & subprocess tests for the hooks |

### Reference Modules

1. `01-foundations-and-anti-tautology.md` — Verification vs. Validation, Error/Fault/Defect/Failure chain, ISTQB 7 principles, Testing Pyramid, STLC, and the Tautological Test Catalog.
2. `02-specification-based-testing.md` — Equivalence Partitioning, Boundary Value Analysis (4 variants), Decision Tables, State Transition Testing, Use Case Testing, and spec-based coverage criteria.
3. `03-structural-and-mutation-testing.md` — CFG, Control Flow, Data Flow (`def-use`), Slice-Based, Mutation Testing score formula, 6 coverage metrics, unreachable-branch case study, and limitations.
4. `04-design-by-contract-and-lsp.md` — Pre-conditions, exact post-conditions, failure contracts, invariants, production enforcement vs. test assertions, contract change compatibility, LSP rules, and contract-to-test derivation.
5. `05-test-doubles-and-testability.md` — Controllability/observability, constructor DI & interface seams, hidden inputs (`IClock`, `IRandom`, `IFileReader`, `IConfig`), Meszaros 5-double taxonomy & decision tree, and 5 anti-patterns.
6. `06-tdd-and-unit-testing-craft.md` — Red-Green-Refactor, TDD as design feedback, FIRST, AAA, naming, logic-free tests, NUnit 4.6 Constraint Model guide, and cross-language idiom cheat sheet.
7. `07-integration-testing.md` — 5 integration defect classes, Big-Bang/Top-Down/Bottom-Up/Hybrid strategies, dependency categories, TestContainers/WireMock/CI tooling, workflow, and best practices.

### Lifecycle Guardrail Hooks

| Hook Script | Event | Behavior |
|---|---|---|
| `hooks/pre_test_write_guard.mjs` | `PreToolUse` | Hard-blocks constant/reflexive tautologies, empty `catch` / `except: pass` blocks, and assertion-less test files. |
| `hooks/post_tool_tracker.mjs` | `PostToolUse` | Audits saved test files for soft smells (control flow in tests, weak-only assertions, overmocking, mixed verification, hidden clock/random, classic NUnit asserts, happy-path-only suites) and tracks whether tests ran after edits. |
| `hooks/pre_invocation_coach.mjs` | `PreInvocation` | Injects queued audit warnings once as a system message and clears them immediately (idempotent debouncing). |
| `hooks/stop_verification_gate.mjs` | `Stop` | Asks to continue once when test or source files changed without a subsequent test run, or when the last test run failed. Never loops (`continuationActive` / `stopGateTriggered`). |

Requires **Node.js** (no external packages needed).

---

## Installation

### Option 1: Install as a Plugin

Clone into your global plugins directory:

```bash
git clone https://github.com/z0orb/effective-software-testing.git ~/.gemini/config/plugins/effective-software-testing
```

On Windows PowerShell:

```powershell
git clone https://github.com/z0orb/effective-software-testing.git "$env:USERPROFILE\.gemini\config\plugins\effective-software-testing"
```

Or add it to a project's `.agents/plugins/effective-software-testing`.

### Option 2: Use Standalone Skill & Hooks in a Project

Copy `skills/effective-software-testing/` into `.agents/skills/` and copy
`hooks.json` plus `hooks/` into `.agents/`.

---

## Running the Hook Self-Tests

```bash
node --test tests/hooks.test.mjs
```
