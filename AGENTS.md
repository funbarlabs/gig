# AGENTS.md — GiG Engineering & Agent Workflow Guidelines

This repository uses a spec-driven, phased development workflow. Follow these conventions on every task.

## 1. Workflow: Plan First, Build in Phases
- **No one-shot implementation:** Do not write or modify application code until we have agreed on a written technical plan.
- **Read-only discovery first:** Inspect relevant models, routes, services, and existing tests before proposing changes. Surface edge cases, concurrency risks, and schema implications upfront.
- **Phased specs:** Break approved features into small, sequential phases documented in `docs/specs/` (or the active feature spec). Implement and verify one phase at a time.
- **Verification before completion:** Every phase must include unit/integration tests and pass linting/typechecking before moving to the next phase.

## 2. Architecture & Ownership Boundaries
- **Keep business logic out of controllers/UI:** Place domain rules (booking state transitions, payout splits, capacity checks, availability windows) in dedicated service/domain modules so they can be tested independently.
- **Database invariants:** Enforce critical constraints (unique booking slots, non-negative capacity, foreign-key integrity) at the database schema level as well as in application validation.
- **No black-box abstractions:** Prefer explicit, readable service methods and clear types over clever metaprogramming or deeply nested wrappers.

## 3. Domain & Edge-Case Guardrails (Live-Show Booking)
- **Timezones & scheduling:** Store all timestamps in UTC; convert to venue-local time only at the presentation boundary. Always test overlapping show windows and midnight rollovers.
- **Concurrency & double-booking:** Guard venue/artist slot reservations and ticket/hold allocations with database transactions or row-level locks to prevent race conditions.
- **Financial & split math:** Never use truncating floor division when splitting guarantees, door deals, or ticket fees—track remainders explicitly and test non-divisible amounts (e.g., $100 split 3 ways).
- **Idempotency:** Webhooks, booking confirmations, and payout triggers must be safe to retry without duplicate side effects.

## 4. Testing & Quality Gates
- **Test dirty inputs, not just happy paths:** Include fixtures for boundary quantities, overlapping dates, canceled/rescheduled shows, and unauthorized roles.
- **Run checks before finishing:**
  - Run unit and integration test suites
  - Run linter and type checks
  - Confirm no `.env` files, API keys, or local SQLite/scratch artifacts are staged.

## 5. Git & Commit Hygiene
- Work on isolated feature branches (`feat/...`, `fix/...`), never directly on `main`.
- Keep commits scoped to a single logical phase with clear, imperative commit messages.