import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

// Runs the hook in a throwaway repo with fake npm/npx, so no real checks run.
const repo = mkdtempSync(join(tmpdir(), "check-hook-"));
const hook = join(repo, ".claude/hooks/check-before-commit.mjs");
mkdirSync(join(repo, ".claude/hooks"), { recursive: true });
cpSync(".claude/hooks/check-before-commit.mjs", hook);
for (const bin of ["npm", "npx"]) {
  writeFileSync(join(repo, bin), '#!/bin/sh\nexit "${FAKE_EXIT:-0}"\n');
  chmodSync(join(repo, bin), 0o755);
}

const run = (command: string, checksExit: number) =>
  spawnSync(process.execPath, [hook], {
    input: JSON.stringify({ tool_name: "Bash", tool_input: { command } }),
    env: { ...process.env, PATH: repo + delimiter + process.env.PATH, FAKE_EXIT: String(checksExit) },
  }).status;

afterAll(() => rmSync(repo, { recursive: true, force: true }));

describe("check-before-commit hook", () => {
  it.each(["git commit -m x", "git add . && git -c user.name=a commit -am x", "git -C . commit", 'git -c user.name="A B" commit -m x', 'git -C "/a b" commit'])(
    "blocks while checks fail, allows when they pass: %s",
    (command) => {
      expect(run(command, 1)).toBe(2);
      expect(run(command, 0)).toBe(0);
    },
  );
  it.each(["git status", "git log --oneline", "git commit-graph write", "npm test"])(
    "ignores other commands: %s",
    (command) => expect(run(command, 1)).toBe(0),
  );
});
