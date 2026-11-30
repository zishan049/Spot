# Spot Desktop Documentation Index

## Read order

1. `README.md` — product overview.
2. `CONTEXT.md` — what is known, decided, proposed and unresolved.
3. `PRD.md` — what the product must do.
4. `MVP.md` — what must ship first.
5. `ARCHITECTURE.md` — how the system is separated.
6. `DESIGN.md` — visual and interaction contract.
7. `APP_FLOW.md` and `ONBOARDING.md` — user journeys.
8. `USER_QUERIES.md` — indexed search semantics.
9. `SECURITY.md` and `AUTHENTICATION_AUTHORIZATION.md` — trust and permissions.
10. `QA.md` — verification strategy.
11. `WIREFRAME.md` and `UI_WIREFRAME.md` — layout references.
12. `AGENTS.md`, `PROMPT.md`, `RULES.md` — implementation-agent operating contract.
13. `DEVELOPMENT_PLAN.md`, `GLOSSARY.md` — execution and shared language.

## Document authority

If documents appear to conflict, use this precedence:
1. Explicit user decisions captured in `CONTEXT.md`.
2. Non-negotiable requirements in `RULES.md`.
3. Product behavior in `PRD.md`.
4. Safety constraints in `SECURITY.md`.
5. Architecture constraints in `ARCHITECTURE.md`.
6. Design implementation details in `DESIGN.md` and wireframes.
7. Proposed defaults in other documents.

Do not silently resolve a contradiction. Record it as an open decision.

## Status labels

- **DECIDED** — explicitly established product direction.
- **REQUIRED** — mandatory for the product.
- **PROPOSED** — sensible desktop implementation proposal; confirm before treating as immutable.
- **TBD** — not yet specified.
- **DEFERRED** — intentionally outside the initial release.
