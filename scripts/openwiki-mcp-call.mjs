#!/usr/bin/env node
/**
 * Minimal stdio JSON-RPC client for `openwiki mcp --host bob`.
 * Usage:
 *   node ~/.openwiki-kit/openwiki-mcp-call.mjs <tool_name> '<json_args>'
 *   echo '<json_args>' | node ~/.openwiki-kit/openwiki-mcp-call.mjs <tool_name>
 */

import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const [, , toolName, inlineArgs] = process.argv;

if (!toolName || toolName === "--help" || toolName === "-h") {
  console.error("Usage: node openwiki-mcp-call.mjs <tool_name> ['<json_args>']");
  process.exit(1);
}

let rawArgs = inlineArgs;
if (!rawArgs && !process.stdin.isTTY) {
  rawArgs = readFileSync(0, "utf8").trim();
}

let args = {};
if (rawArgs) {
  try {
    args = JSON.parse(rawArgs);
  } catch (err) {
    console.error(`Invalid JSON arguments: ${err.message}`);
    process.exit(1);
  }
}

const localBin = join(homedir(), ".local", "bin", "openwiki");
const command = existsSync(localBin) ? localBin : "openwiki";

const child = spawn(command, ["mcp", "--host", "bob"], {
  stdio: ["pipe", "pipe", "pipe"],
});

let stdoutBuf = "";
let stderrBuf = "";
let nextId = 1;
let initialized = false;
let callSent = false;

child.stderr.on("data", (chunk) => {
  stderrBuf += chunk.toString();
});

function send(msg) {
  child.stdin.write(JSON.stringify(msg) + "\n");
}

child.stdout.on("data", (chunk) => {
  stdoutBuf += chunk.toString();
  const lines = stdoutBuf.split("\n");
  stdoutBuf = lines.pop() ?? "";

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch {
      continue;
    }

    if (msg.id === 1 && !initialized) {
      initialized = true;
      send({ jsonrpc: "2.0", method: "notifications/initialized" });
      callSent = true;
      send({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: toolName, arguments: args },
      });
    } else if (msg.id === 2 && callSent) {
      if (msg.error) {
        console.error(JSON.stringify(msg.error, null, 2));
        child.kill();
        process.exit(1);
      }

      const content = msg.result?.content ?? [];
      const textParts = content
        .filter((c) => c.type === "text" && typeof c.text === "string")
        .map((c) => c.text);

      if (textParts.length > 0) {
        console.log(textParts.join("\n"));
      } else {
        console.log(JSON.stringify(msg.result, null, 2));
      }

      const isError = Boolean(msg.result?.isError);
      child.kill();
      process.exit(isError ? 1 : 0);
    }
  }
});

child.on("error", (err) => {
  console.error(`Failed to start ${command}: ${err.message}`);
  process.exit(1);
});

child.on("exit", (code) => {
  if (!callSent) {
    console.error(`openwiki MCP exited before completing call (code ${code}). ${stderrBuf}`);
    process.exit(code || 1);
  }
});

send({
  jsonrpc: "2.0",
  id: nextId++,
  method: "initialize",
  params: {
    protocolVersion: "2024-11-05",
    capabilities: {},
    clientInfo: { name: "openwiki-kit-caller", version: "1.0.0" },
  },
});
