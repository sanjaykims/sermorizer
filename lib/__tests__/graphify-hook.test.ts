import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

const repo = mkdtempSync(join(tmpdir(), "graphify-hook-"));
const hook = join(repo, ".claude/hooks/graphify-first.mjs");
const stamp = join(repo, "graphify-out/cache/last_query_stamp");
mkdirSync(join(repo, "graphify-out/cache"), { recursive: true });
cpSync(".claude/hooks/graphify-first.mjs", hook);
writeFileSync(join(repo, "graphify-out/graph.json"), "{}");

const run = (tool_name: string, tool_input: object) =>
  spawnSync("node", [hook], { input: JSON.stringify({ tool_name, tool_input, cwd: repo }) }).status;
const asked = (minutesAgo: number) => {
  writeFileSync(stamp, "");
  const t = Date.now() / 1000 - minutesAgo * 60;
  utimesSync(stamp, t, t);
};

beforeEach(() => rmSync(stamp, { force: true }));
afterAll(() => rmSync(repo, { recursive: true, force: true }));

describe("graphify-first hook", () => {
  it("blocks edits until graphify was asked, and again after 15 minutes", () => {
    const edit = { file_path: join(repo, "app/page.tsx") };
    expect(run("Edit", edit)).toBe(2);
    asked(1);
    expect(run("Edit", edit)).toBe(0);
    asked(16);
    expect(run("Edit", edit)).toBe(2);
  });
  it.each(["sed -i s/a/b/ lib/x.ts", "echo hi > lib/x.ts", "cat a >> b", "git apply x.patch"])(
    "blocks the shell write: %s",
    (command) => expect(run("Bash", { command })).toBe(2),
  );
  it.each([
    "npm test 2>&1 | tail -5",
    "npm run build > /dev/null",
    "graphify query 'x' && sed -i s/a/b/ lib/x.ts",
    "node -e '[1].map(a => a)'",
    "git status",
  ])("lets through: %s", (command) => expect(run("Bash", { command })).toBe(0));
  it("ignores files outside the repo and the graph itself", () => {
    expect(run("Write", { file_path: "/tmp/notes.txt" })).toBe(0);
    expect(run("Write", { file_path: join(repo, "graphify-out/graph.json") })).toBe(0);
  });
});
