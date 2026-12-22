# firefox-style-governance

[简体中文](README.md) | English

**Structure over prompts: a zero-dependency repository governance toolkit and Agent Skill inspired by Firefox's engineering practices.**

[![CI](https://github.com/Piloting06/firefox-style-governance/actions/workflows/ci.yml/badge.svg)](https://github.com/Piloting06/firefox-style-governance/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-18%2B%20zero--deps-0f172a?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-0f172a?style=flat-square)

> Don't write prompts. Build the place they belong.

Inspired by how Mozilla Firefox structures agent instructions (compact root `AGENTS.md`, module-scoped maps, lazy-loaded skills, and diff-triggered review checklists), this repository extends the pattern with an **append-only ADR ledger** and **six-tier delivery fact discipline**.

## Problems It Solves

1. **Prompt bloat** — Stuffing every rule into a single always-loaded prompt until nobody reads it and agents confidently follow stale instructions.
2. **Documentation rot** — Duplicating versions, statuses, and runbooks across multiple files until they silently contradict one another.
3. **Delivery inflation** — Calling "merged" "deployed", or treating mocked demos as production-verified features.

## Quickstart

Requires **Node.js 18+** with zero third-party dependencies.

### 1. Install as an Agent Skill

```sh
git clone https://github.com/Piloting06/firefox-style-governance.git
cd firefox-style-governance
cp -R skill ~/.claude/skills/firefox-style-governance
node ~/.claude/skills/firefox-style-governance/scripts/selftest.mjs
```

The `skill/` directory is self-contained and can be copied directly into Claude Code, Codex, ZCode, Cursor, or any compatible skill directory.

### 2. Retrofit an Existing Repository

```sh
# Preview missing governance files (dry-run by default)
node skill/scripts/scaffold.mjs --root /path/to/repo

# Create missing files without ever overwriting existing ones
node skill/scripts/scaffold.mjs --root /path/to/repo --write

# Resolve minimal context docs for a specific diff
node skill/scripts/context.mjs --root /path/to/repo --files src/auth.ts

# Audit structure, line budgets, frozen ADRs, broken links, and stale line numbers
node skill/scripts/check.mjs --root /path/to/repo --base origin/main
```

## Core Invariants

- **Single home for every kind of fact**: Global red lines in root `AGENTS.md`, module maps in `<module>/AGENTS.md`, live operational state in `docs/status.md`, approved rules in `docs/scope.md`, architectural trade-offs in `docs/adr/`, and change summaries in PRs.
- **Anti-rot references**: Reference symbol names instead of mutable line numbers; point to canonical sources instead of copying status numbers.
- **Frozen, append-only ADRs**: Once an ADR is `Accepted`, its body is immutable (enforced by `check.mjs --base`). Reversing a decision requires a new ADR linked via `Superseded` / `Supersedes`.
- **Six-tier delivery facts**: Strictly distinguish *approved → implemented → merged → deployed → verified → accepted*, backed by explicit evidence.

See [docs/status.md](docs/status.md) for current verification status and [skill/references/principles.md](skill/references/principles.md) for full rationale.

## License

[MIT](LICENSE)
