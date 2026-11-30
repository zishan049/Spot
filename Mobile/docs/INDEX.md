# Spot Mobile — Documentation Index & Source-of-Truth Guide

**Document Status:** Master Navigation Index, Authority Hierarchy & Consistency Matrix  
**Applies To:** Spot Mobile — Native Android (Kotlin + Jetpack Compose) & Native iOS (Swift + SwiftUI)  
**Entry Point:** [README.md](./README.md) · **Manifest:** [PACKAGE_MANIFEST.json](./PACKAGE_MANIFEST.json)

---

## 1. Documentation Root & Complete 28-File Catalog

This documentation package is the single authoritative specification for **Spot Mobile**. It does **not** describe Spot Desktop or any cross-platform UI runtime.

### Root Package Files
- **[README.md](./README.md):** Entry point, product overview, native stacks, MVP & safety summary, and documentation links.
- **[INDEX.md](./INDEX.md):** This master index, reading orders, authority hierarchy, conflict resolution policy, and feature-to-document consistency matrix.
- **[PACKAGE_MANIFEST.json](./PACKAGE_MANIFEST.json):** Machine-readable Spot Mobile manifest listing every file, category, status, description, and dependency.

---

### Group 1 — Product

| Document | Purpose | Contains | Audience | Related Docs |
|---|---|---|---|---|
| [Product/PRD.md](./Product/PRD.md) | Authoritative product requirements | Vision, goals, non-goals, complete `FR-01`–`FR-46` (11 fields each), `NFR-01`–`NFR-12` | Product, Engineering, QA, AI Agents | `OPEN_DECISIONS.md`, `MVP.md`, `SPOT_APP_FLOW.md` |
| [Product/MVP.md](./Product/MVP.md) | Release scoping & feature prioritization | P0/P1/P2 classification, dependencies, user value, complexity, dependency graph, MVP acceptance criteria | Product, Engineering, QA | `PRD.md`, `DEVELOPMENT_PLAN.md`, `OPEN_DECISIONS.md` |
| [Product/CONTEXT.md](./Product/CONTEXT.md) | Shared product decisions & domain model | Core product decisions, non-goals, shared conceptual entities (`AudioTrack`, `MusicSource`, `PlayCard`, etc.), platform divergence summary | All Contributors | `PRD.md`, `DATABASE.md`, `GLOSSARY.md` |
| [Product/GLOSSARY.md](./Product/GLOSSARY.md) | Canonical terminology reference | Standardized Spot Mobile definitions (`Song Space`, `PlayCard`, `Smart Sort`, `Mini Player`, `Full Player`, `Format Badge`, etc.) and banned terms | All Contributors & AI Agents | `OPEN_DECISIONS.md`, `PRD.md`, `DESIGN.md` |
| [Product/ONBOARDING.md](./Product/ONBOARDING.md) | First-launch & permission recovery flows | Welcome, optional Local Profile (`OD-03`), source selection, denial/retry, read-only initial scan, returning/revoked source recovery | Product, Mobile Engineers, UX, QA | `AUTHENTICATION_AUTHORIZATION.md`, `SPOT_APP_FLOW.md` |
| [Product/OPEN_DECISIONS.md](./Product/OPEN_DECISIONS.md) | Authoritative unresolved-decisions registry | `OD-01`–`OD-20`: conflicting/unfinalized topics, options, recommendations, Android/iOS impact, pending approval status | Product Owner, Architects, AI Agents | `PRD.md`, `MVP.md`, `INDEX.md`, `PROMPT.md` |
| [Product/USER_QUERIES.md](./Product/USER_QUERIES.md) | Local offline search behavior spec | Search categories, FTS ranking, case/diacritic matching, empty/no-result states, format filtering, query preservation, P2 NLP non-dependency | Product, Mobile Engineers, QA | `DATABASE.md`, `SPOT_APP_FLOW.md`, `QA.md` |

### Group 2 — UX and Design

| Document | Purpose | Contains | Audience | Related Docs |
|---|---|---|---|---|
| [UX-Design/DESIGN.md](./UX-Design/DESIGN.md) | Visual design system & token spec | `Spot Music` & `Spot Studio` themes, v1.0 reference colors/typography vs `[Proposed]` tokens (`OD-19`, `OD-20`), components, states, motion, haptics, WCAG AA a11y, Compose/SwiftUI patterns | Designers, Android & iOS UI Engineers | `UI_WIREFRAME.md`, `AUDIO_COMPATIBILITY.md`, `OPEN_DECISIONS.md` |
| [UX-Design/APP_FLOW.md](./UX-Design/APP_FLOW.md) | High-level navigation & journey overview | Top-level navigation Mermaid diagrams and primary loops linking directly into `SPOT_APP_FLOW.md` | Product, Engineers, New Contributors | `SPOT_APP_FLOW.md`, `WIREFRAME.md`, `PLAYBACK_ENGINE.md` |
| [UX-Design/SPOT_APP_FLOW.md](./UX-Design/SPOT_APP_FLOW.md) | Authoritative detailed behavioral spec | Preserved 150-section interaction spec + Android/iOS equivalents + `#151` Master Behavioral Contract Matrix | Product, Android & iOS Engineers, UX, QA | `APP_FLOW.md`, `PRD.md`, `PLAYBACK_ENGINE.md`, `SECURITY.md` |
| [UX-Design/WIREFRAME.md](./UX-Design/WIREFRAME.md) | Platform-neutral structural wireframes | 18 ASCII structural screen layouts (Onboarding through Error/Recovery states) | Designers, Mobile UI Engineers, Product | `UI_WIREFRAME.md`, `DESIGN.md`, `APP_FLOW.md` |
| [UX-Design/UI_WIREFRAME.md](./UX-Design/UI_WIREFRAME.md) | Detailed UI interaction behaviors | Search pill collapse, transparent nav, Mini/Full Player ergonomics, track gestures + button parity, PlayCard view switching, Smart Sort review, responsive tablet/landscape | Designers, Android & iOS UI Engineers, QA | `WIREFRAME.md`, `DESIGN.md`, `SPOT_APP_FLOW.md` |

### Group 3 — Architecture

| Document | Purpose | Contains | Audience | Related Docs |
|---|---|---|---|---|
| [Architecture/ARCHITECTURE.md](./Architecture/ARCHITECTURE.md) | System technical architecture overview | Boundaries, native platform split, inward dependency rules, 8 Mermaid diagrams (System, Android, iOS, Scanning, Smart Sort, Playback, Data Flow, Dependency Direction) | Architects, Android & iOS Engineers, AI Agents | `DATABASE.md`, `PLAYBACK_ENGINE.md`, `AUDIO_COMPATIBILITY.md`, `PLATFORM_IMPLEMENTATION.md` |

### Group 4 — Data and Playback

| Document | Purpose | Contains | Audience | Related Docs |
|---|---|---|---|---|
| [Architecture/DATABASE.md](./Architecture/DATABASE.md) | Local persistence & schema specification | 19 entities with types/PKs/FKs/indexes, FTS search indexing, migrations, transaction safety, `SortOperationJournal`, Room vs SwiftData/Core Data (`OD-09`), Mermaid ER diagram | Android & iOS Data Engineers, Architects | `ARCHITECTURE.md`, `CONTEXT.md`, `SECURITY.md`, `QA.md` |
| [Architecture/PLAYBACK_ENGINE.md](./Architecture/PLAYBACK_ENGINE.md) | Global playback & queue architecture | Single-controller architecture, 7-state machine (`stateDiagram-v2`), queue mutations, Fisher-Yates shuffle, repeat, restoration, interruptions, Media3 vs AVFoundation/MediaPlayer details | Android & iOS Audio Engineers, QA | `ARCHITECTURE.md`, `SPOT_APP_FLOW.md`, `AUDIO_COMPATIBILITY.md` |
| [Architecture/AUDIO_COMPATIBILITY.md](./Architecture/AUDIO_COMPATIBILITY.md) | Audio format, codec & badge spec | Extension vs container vs codec detection, honest Android/iOS format matrix (incl. iOS `.ogg`/Ogg-`.opus` limits `OD-11`), metadata/artwork/lyrics extraction, `AudioFormatBadge` (`OD-19`) | Audio Engineers, Designers, QA | `PLAYBACK_ENGINE.md`, `DESIGN.md`, `SECURITY.md` |

### Group 5 — Platform Engineering

| Document | Purpose | Contains | Audience | Related Docs |
|---|---|---|---|---|
| [Platform/PLATFORM_IMPLEMENTATION.md](./Platform/PLATFORM_IMPLEMENTATION.md) | Native Android & iOS engineering plans | Kotlin/Compose/Media3/Room/SAF/WorkManager plan & Swift/SwiftUI/AVFoundation/Bookmarks/`NSFileCoordinator` plan + 4 Mermaid diagrams | Android & iOS Engineers, AI Agents | `ARCHITECTURE.md`, `DATABASE.md`, `PLAYBACK_ENGINE.md`, `RELEASE_DEPLOYMENT.md` |

### Group 6 — Security

| Document | Purpose | Contains | Audience | Related Docs |
|---|---|---|---|---|
| [Security/SECURITY.md](./Security/SECURITY.md) | Security, privacy & file-safety spec | Local-first privacy, read-only scan boundary, non-atomic Smart Sort journal safety, untrusted tag/artwork hardening (path traversal & OOM guards), log redaction, backup validation, Threat Model | Security Reviewers, Mobile Engineers, QA | `AUTHENTICATION_AUTHORIZATION.md`, `DATABASE.md`, `QA.md` |
| [Security/AUTHENTICATION_AUTHORIZATION.md](./Security/AUTHENTICATION_AUTHORIZATION.md) | Auth & OS permission model | Zero-account guarantee, local-only profile boundary (`OD-03`), Android SAF/runtime vs iOS Document Picker/Security-Scoped Bookmark authorization & revocation states | Security, Onboarding & Storage Engineers | `SECURITY.md`, `ONBOARDING.md`, `PLATFORM_IMPLEMENTATION.md` |

### Group 7 — Quality Assurance

| Document | Purpose | Contains | Audience | Related Docs |
|---|---|---|---|---|
| [Quality/QA.md](./Quality/QA.md) | Complete QA & verification strategy | All 28 test areas, Android & iOS platform matrices, real-device matrix (`OD-08`), proposed performance targets, strict release gates (`RG-01`–`RG-09`) | QA Engineers, Android & iOS Developers, Release Leads | `PRD.md`, `MVP.md`, `RELEASE_DEPLOYMENT.md`, `AGENTS.md` |

### Group 8 — Development

| Document | Purpose | Contains | Audience | Related Docs |
|---|---|---|---|---|
| [Development/DEVELOPMENT_PLAN.md](./Development/DEVELOPMENT_PLAN.md) | Phased delivery roadmap | 7 phases with deliverables, dependencies, parallel Android/iOS/shared tracks, Phase 5 Smart Sort safety gate, acceptance & exit criteria | Engineering Leads, Project Planners, AI Agents | `MVP.md`, `PLATFORM_IMPLEMENTATION.md`, `RELEASE_DEPLOYMENT.md` |
| [Development/RELEASE_DEPLOYMENT.md](./Development/RELEASE_DEPLOYMENT.md) | Build, signing & release guide | Gradle/Xcode build variants, placeholders for IDs/signing, Manifest/`Info.plist` audio & privacy declarations, store privacy disclosures, staged rollout & hotfix rules | Release Engineers, Mobile Leads | `DEVELOPMENT_PLAN.md`, `QA.md`, `SECURITY.md` |

### Group 9 — AI Agent Instructions

| Document | Purpose | Contains | Audience | Related Docs |
|---|---|---|---|---|
| [AI-Agent/AGENTS.md](./AI-Agent/AGENTS.md) | AI coding agent governance & workflow | Reading order, native mandates, layer boundaries, file safety, 12-step implementation workflow, prohibitions, Definition of Done & reporting format | AI Coding Agents, Tech Leads | `RULES.md`, `PROMPT.md`, `INDEX.md` |
| [AI-Agent/RULES.md](./AI-Agent/RULES.md) | Strict non-negotiable engineering rules | Product, Architecture, File Safety, UI, and Development rules enforced as release blockers | All Engineers & AI Agents | `AGENTS.md`, `SECURITY.md`, `QA.md` |
| [AI-Agent/PROMPT.md](./AI-Agent/PROMPT.md) | Master implementation handoff prompt | Comprehensive 15-mandate prompt, prohibitions, DoD checklist, and completion report template for implementation agents | AI Coding Agents | `AGENTS.md`, `RULES.md`, `OPEN_DECISIONS.md` |

---

## 2. Recommended Reading Orders

| Role / Goal | Reading Sequence |
|---|---|
| **Product Understanding** | `README.md` → `Product/CONTEXT.md` → `Product/GLOSSARY.md` → `Product/OPEN_DECISIONS.md` → `Product/PRD.md` → `Product/MVP.md` → `UX-Design/APP_FLOW.md` → `UX-Design/SPOT_APP_FLOW.md` |
| **UX & UI Engineering** | `Product/GLOSSARY.md` → `UX-Design/DESIGN.md` → `UX-Design/WIREFRAME.md` → `UX-Design/UI_WIREFRAME.md` → `UX-Design/SPOT_APP_FLOW.md` → `Architecture/AUDIO_COMPATIBILITY.md` |
| **Technical Architecture & Platform** | `README.md` → `Architecture/ARCHITECTURE.md` → `Architecture/DATABASE.md` → `Architecture/PLAYBACK_ENGINE.md` → `Architecture/AUDIO_COMPATIBILITY.md` → `Platform/PLATFORM_IMPLEMENTATION.md` → `Security/SECURITY.md` |
| **QA, Security & Release** | `Security/SECURITY.md` → `Security/AUTHENTICATION_AUTHORIZATION.md` → `Quality/QA.md` → `Development/DEVELOPMENT_PLAN.md` → `Development/RELEASE_DEPLOYMENT.md` |
| **AI Coding Agent Onboarding** | `INDEX.md` → `Product/OPEN_DECISIONS.md` → `Product/GLOSSARY.md` → `AI-Agent/AGENTS.md` → `AI-Agent/RULES.md` → `AI-Agent/PROMPT.md` → Feature-specific docs |

---

## 3. Authority Hierarchy & Conflict Resolution

When interpreting Spot Mobile documentation, follow this strict authority order:

1. **[Product/OPEN_DECISIONS.md](./Product/OPEN_DECISIONS.md)** (`OD-01`–`OD-20`) & **[Product/GLOSSARY.md](./Product/GLOSSARY.md)**: Governing authority on unresolved decisions and canonical terms.
2. **[AI-Agent/RULES.md](./AI-Agent/RULES.md)** & **[Security/SECURITY.md](./Security/SECURITY.md)**: Non-negotiable engineering, privacy, and file-safety constraints.
3. **[Product/PRD.md](./Product/PRD.md)**: Authoritative catalog of *what* Spot Mobile must do (`FR-01`–`FR-46`, `NFR-01`–`NFR-12`).
4. **[UX-Design/SPOT_APP_FLOW.md](./UX-Design/SPOT_APP_FLOW.md)**: Authoritative specification of *how* user interactions and edge cases behave (`#01`–`#151`).
5. **[UX-Design/DESIGN.md](./UX-Design/DESIGN.md)**: Authoritative visual system, theme parity, and component tokens.
6. **[Architecture/ARCHITECTURE.md](./Architecture/ARCHITECTURE.md)**, **[DATABASE.md](./Architecture/DATABASE.md)**, **[PLAYBACK_ENGINE.md](./Architecture/PLAYBACK_ENGINE.md)**, **[AUDIO_COMPATIBILITY.md](./Architecture/AUDIO_COMPATIBILITY.md)**: Authoritative data, playback, and compatibility architecture.
7. **[Platform/PLATFORM_IMPLEMENTATION.md](./Platform/PLATFORM_IMPLEMENTATION.md)**: Authoritative native Android and iOS engineering implementation plans.
8. **[Quality/QA.md](./Quality/QA.md)** & **[Development/RELEASE_DEPLOYMENT.md](./Development/RELEASE_DEPLOYMENT.md)**: Verification and release gates.
9. **[AI-Agent/AGENTS.md](./AI-Agent/AGENTS.md)** & **[AI-Agent/PROMPT.md](./AI-Agent/PROMPT.md)**: Coding agent workflow and handoff instructions.

**Conflict Resolution Protocol:** If any two documents appear to conflict, **do not** silently choose whichever document you read last. Check [OPEN_DECISIONS.md](./Product/OPEN_DECISIONS.md); if not yet recorded, record the conflict explicitly, keep code behind a reversible boundary, and report it before making irreversible architecture changes.

---

## 4. Feature-to-Document Consistency Matrix

Every major product capability is accounted for across Product, UX/Flow, Architecture/Data, Platform/Security, and QA:

| Feature / Capability | PRD (`Product/PRD.md`) | App Flow (`SPOT_APP_FLOW.md` / `APP_FLOW.md`) | Architecture / DB / Engine | Platform / Security | QA (`Quality/QA.md`) | Open Decisions |
|---|---|---|---|---|---|---|
| **First Launch & Onboarding** | `FR-01`, `FR-02` | `#06`–`#13`, `ONBOARDING.md` | `ARCHITECTURE.md` | `AUTHENTICATION_AUTHORIZATION.md`, `PLATFORM_IMPLEMENTATION.md` | `#6`, `#7`, `#16`, `#24` | `OD-03`, `OD-08`, `OD-10` |
| **Local Profile** | `FR-03` | `#08`, `#19` | `DATABASE.md` (`AppPreference`) | `AUTHENTICATION_AUTHORIZATION.md` §1.1 | `#16`, `#24` | `OD-03` |
| **Music Source Selection & Permissions** | `FR-04`, `FR-05`, `FR-40` | `#09`, `#48`, `#129`, `ONBOARDING.md` | `DATABASE.md` (`MusicSource`) | `PLATFORM_IMPLEMENTATION.md`, `SECURITY.md` §2.2 | `#15`, `#16`, Android & iOS Matrices | `OD-01`, `OD-08`, `OD-10` |
| **Read-Only Library Scanning** | `FR-06`, `FR-07`, `FR-08` | `#10`–`#11`, `#49`–`#51`, `#127` | `ARCHITECTURE.md` §5.1, `DATABASE.md` (`ScanSession`) | `SECURITY.md` §2.1, `RULES.md` §3.1 | `#17`, `#23` (File Safety) | `OD-10`, `OD-11`, `OD-13` |
| **Audio Format Detection & Format Badges** | `FR-07`, `FR-34` | `#23`, `#26`, `#39`, `#79` | `AUDIO_COMPATIBILITY.md`, `DATABASE.md` (`AudioTrack`) | `DESIGN.md` §4.3, `RULES.md` §4.3 | `#1`, `#17`, `#9` (A11y labels) | `OD-11`, `OD-19` |
| **Home Discovery & Search Pill** | `FR-09`, `FR-43` | `#14`–`#20`, `UI_WIREFRAME.md` | `DATABASE.md` (`PlaybackHistory`) | `DESIGN.md` §5, `WIREFRAME.md` §2 | `#6`, `#7`, `#27` | `OD-06`, `OD-07` |
| **Local Search & History** | `FR-13`, `FR-14` | `#21`–`#25`, `#104`, `#111`, `USER_QUERIES.md` | `DATABASE.md` §5 (FTS4/FTS5), `ARCHITECTURE.md` | `SECURITY.md` §4 (log redaction) | `#18`, `#27` | `OD-09` |
| **Library, Albums & Artists** | `FR-09`, `FR-11`, `FR-12` | `#26`–`#28`, `#112`, `#125` | `DATABASE.md` (`AudioTrack`, `Album`, `Artist`) | `PLATFORM_IMPLEMENTATION.md` | `#4`, `#6`, `#15`, `#27` | `OD-01` |
| **Track Details / Song Space** | `FR-10`, `FR-32` | `#09`, `#48`, `#52`–`#55`, `#79` | `DATABASE.md` (`MusicSource`, `AudioTrack`), `AUDIO_COMPATIBILITY.md` | `PLATFORM_IMPLEMENTATION.md`, `UI_WIREFRAME.md` §7 | `#21`, `#22` | `OD-01`, `OD-05` |
| **Playlists / PlayCards & View Sync** | `FR-15`, `FR-16`, `FR-17` | `#56`–`#62`, `#103` | `DATABASE.md` (`PlayCard`, `PlayCardEntry`) | `DESIGN.md` §5, `UI_WIREFRAME.md` §6 | `#19`, `#20`, `#23` | `OD-02`, `OD-05` |
| **Mini Player, Full Player & Queue** | `FR-18`–`FR-26` | `#63`–`#75`, `#80`–`#81`, `#110` | `PLAYBACK_ENGINE.md`, `DATABASE.md` (`QueueEntry`, `PlaybackState`) | `PLATFORM_IMPLEMENTATION.md`, `DESIGN.md` §5 | `#2`, `#7`, `#10`, `#11`, `#25` | `OD-17`, `OD-18` |
| **Background Playback, Controls & Interruptions** | `FR-27`–`FR-31` | `#82`–`#87`, `#133`–`#134` | `PLAYBACK_ENGINE.md` §4–§5 | `PLATFORM_IMPLEMENTATION.md`, `RELEASE_DEPLOYMENT.md` §5 | `#12`, `#13`, `#14`, Android & iOS Matrices | `OD-08`, `OD-17` |
| **Artwork, Lyrics & Credits** | `FR-35`, `FR-36`, `FR-37` | `#77`, `#78`, `#123` | `AUDIO_COMPATIBILITY.md`, `DATABASE.md` (`ArtworkReference`, `LyricsReference`) | `SECURITY.md` §3 (OOM/text limits) | `#1`, `#17`, `#21`, `#28` | `OD-14` |
| **Metadata Editing** | `FR-38` | `#29`, `#122` | `DATABASE.md` (`MetadataOverride`) | `RULES.md` §3.6, `SECURITY.md` | `#23` (File Safety) | `OD-15` |
| **Smart Sort & Crash Recovery** | `FR-33` | `#31`–`#47`, `#116`, `#132` | `ARCHITECTURE.md` §5.2, `DATABASE.md` (`SortPlan`, `SortOperationJournal`) | `SECURITY.md` §2–§3 (Path traversal), `DEVELOPMENT_PLAN.md` Phase 5 | `#22`, `#23`, `#28` | `OD-05`, `OD-12`, `OD-13` |
| **Missing Files & Remove vs Delete Safety** | `FR-39`, `FR-41` | `#29`–`#30`, `#50`–`#51`, `#88`–`#89`, `#106`, `#130` | `DATABASE.md` §6 (`availabilityStatus`), `PLAYBACK_ENGINE.md` | `SECURITY.md` §2.1, `RULES.md` §3.5 | `#10`, `#15`, `#17`, `#23` | `OD-11` |
| **Themes (`Spot Music` & `Spot Studio`)** | `FR-44` | `#94`–`#97`, `#128` | `ARCHITECTURE.md` | `DESIGN.md` §3–§4, `UI_WIREFRAME.md` §9 | `#8`, `#9` (WCAG AA), `RG-06` | `OD-04`, `OD-20` |
| **Settings & Backup/Restore** | `FR-42`, `FR-43` | `#91`–`#100` | `DATABASE.md` (`AppPreference`, §6.4) | `SECURITY.md` §3 (`TM-06`), `RELEASE_DEPLOYMENT.md` | `#26`, `#24` | `OD-06`, `OD-16` |
| **Offline, Privacy & Accessibility** | `FR-45`, `FR-46`, `NFR-01`–`NFR-12` | `#90`, `#101`, `#135`–`#138` | `ARCHITECTURE.md` §6 | `SECURITY.md`, `DESIGN.md` §8 | `#9`, `#24`, `#27`, `RG-08`, `RG-09` | `OD-08`, `OD-20` |
