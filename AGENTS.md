# AGENTS.md - Sermorizer

Read `CLAUDE.md` before writing code; it contains the product rules, trust
model, and quality gate for this repo.

## Graphify First

This repo commits a Graphify snapshot in `graphify-out/`.

**Mandatory rule for future development:** Codex, Claude, Antigravity, and any
other coding agent must use Graphify before broad source exploration or making
a development plan. Start from the graph for codebase questions, architecture
work, impact analysis, "where is X?" exploration, and every code change,
however small. Only skip this if `graphify-out/graph.json` is absent/broken or the
user explicitly says not to use Graphify.

If `graphify` is not already on PATH, install it in a temp venv:

```bash
GRAPHIFY_VENV="${TMPDIR:-/tmp}/graphify-sermorizer-venv"
python3 -m venv "$GRAPHIFY_VENV"
"$GRAPHIFY_VENV/bin/python" -m pip install --upgrade pip graphifyy==0.9.26
export PATH="$GRAPHIFY_VENV/bin:$PATH"
```

Rules:

- In Claude Code this is enforced: `.claude/hooks/graphify-first.mjs` blocks file
  edits until `graphify query`, `explain` or `path` has run in the last 15
  minutes. Query again when the work moves to another area.
- Start each development session by running a focused
  `graphify query "<question>"` when `graphify-out/graph.json` exists.
- Use `graphify explain "<node>"` for a focused concept and
  `graphify path "<A>" "<B>"` for relationships between two parts of the app.
- Read `graphify-out/GRAPH_REPORT.md` only for broad architecture review or
  when query/path/explain do not return enough context.
- After modifying code, refresh the snapshot with:

```bash
graphify extract . --code-only --out .
graphify cluster-only . --graph graphify-out/graph.json --no-label
graphify tree --graph graphify-out/graph.json --output graphify-out/GRAPH_TREE.html --root . --label Sermorizer
```

Dirty `graphify-out/` files are expected after code changes; keep them in the
same commit when the graph changed.

## Ponytail On Every Change

**Mandatory, for every code change however small:** follow Ponytail (the
smallest complete change). Read
`.claude/skills/ponytail/SKILL.md` before the first edit of a session.
Say "stop ponytail" to turn it off for a session.

_Graphify and Ponytail rules updated 2026-12-27-21-49-17-KST._
