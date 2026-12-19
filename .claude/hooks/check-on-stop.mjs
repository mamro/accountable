// Stop hook: run `npm run check:quick`; on failure block the stop once so the agent can fix it.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import process from "node:process";

const input = JSON.parse(readFileSync(0, "utf8"));
if (input.stop_hook_active) process.exit(0); // already blocked once: let the agent stop

const result = spawnSync("npm run check:quick", {
  shell: true,
  cwd: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
  encoding: "utf8",
});
if (result.status === 0) process.exit(0);

const output = `${result.stdout}\n${result.stderr}`.slice(-6000);
const reason = `npm run check:quick failed. Fix these problems:\n${output}`;
process.stdout.write(JSON.stringify({ decision: "block", reason }));
