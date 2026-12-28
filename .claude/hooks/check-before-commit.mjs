#!/usr/bin/env node
// PreToolUse hook: no `git commit` until the repo's checks pass.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const CHECKS = "npm run lint && npx --no-install tsc --noEmit && npm test && npm run build";
// An option value may hold quoted spaces: git -c user.name="A B" commit
const VALUE = /(?:"[^"]*"|'[^']*'|[^\s"'])+/.source;
const COMMIT = new RegExp(`\\bgit(\\s+-[cC]\\s+${VALUE}|\\s+--?[\\w-]+(=${VALUE})?)*\\s+commit(?![-\\w])`);

const { tool_input = {} } = JSON.parse(readFileSync(0, "utf8"));
if (COMMIT.test(tool_input.command ?? "")) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const r = spawnSync(CHECKS, { cwd: root, shell: true, encoding: "utf8", maxBuffer: 2 ** 26 });
  if (r.status !== 0) {
    console.error(
      `Commit blocked: checks failed (${CHECKS}). Fix them, then commit again. ` +
        `If dependencies are missing, run npm ci.\n${(r.stdout + r.stderr).slice(-4000)}`,
    );
    process.exit(2); // 2 = block the tool call and show this message to the agent
  }
}
