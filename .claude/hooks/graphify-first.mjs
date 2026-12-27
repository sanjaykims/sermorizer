#!/usr/bin/env node
// PreToolUse hook: no file edit until graphify was asked in the last 15 minutes.
// `graphify query|explain|path` touches the stamp file itself.
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const out = join(root, "graphify-out");
const stamp = join(out, "cache", "last_query_stamp");
const { tool_name, tool_input = {}, cwd = root } = JSON.parse(readFileSync(0, "utf8"));

// shortcut: a pattern match on shell writes, so an unusual one can slip through; parse the command if that happens.
const SHELL_WRITE =
  /\bsed\s+(-\S+\s+)*-\w*i|\bperl\s+-\w*i|\btee\s|\bpatch\s|\bgit\s+(apply|am)\b|writeFile|write_text|open\([^)]*,\s*['"][wa]|(^|[^\d&>=-])>{1,2}\s*(?![&\s]|\/dev\/|\/tmp\/)/m;

function editsRepo() {
  if (tool_name === "Bash") {
    const cmd = tool_input.command ?? "";
    return SHELL_WRITE.test(cmd) && !/\bgraphify\s+(query|explain|path)\b/.test(cmd);
  }
  const file = relative(root, resolve(cwd, tool_input.file_path ?? tool_input.notebook_path ?? ""));
  return !file.startsWith("..") && !file.startsWith("graphify-out");
}

const fresh = existsSync(stamp) && Date.now() - statSync(stamp).mtimeMs < 15 * 60_000;

if (!fresh && existsSync(join(out, "graph.json")) && editsRepo()) {
  console.error(
    'Graphify first: run `graphify query "<what you are changing>"` (or explain / path) in the repo root, then retry this edit. ' +
      "If graphify is not installed, CLAUDE.md > Graphify First has the install commands.",
  );
  process.exit(2); // 2 = block the tool call and show this message to the agent
}
