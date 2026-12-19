// PreToolUse hook: deny any Edit/Write/NotebookEdit that targets a .env file.
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import process from "node:process";

const input = JSON.parse(readFileSync(0, "utf8"));
const target = input.tool_input?.file_path ?? input.tool_input?.notebook_path ?? "";
const name = basename(target.replaceAll("\\", "/"));

if (name === ".env" || (name.startsWith(".env.") && name !== ".env.example")) {
  process.stderr.write(`Blocked: editing ${name} is not allowed. Ask the user to change it.\n`);
  process.exit(2);
}
