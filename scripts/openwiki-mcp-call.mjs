#!/usr/bin/env node
/**
 * Persistent stdio JSON-RPC client for `openwiki mcp --host bob`.
 * Keeps a background `openwiki mcp` process alive over a Unix domain socket so
 * in-memory run state (`runId` from `openwiki_begin`) persists across calls.
 *
 * Usage:
 *   node ~/.openwiki-kit/openwiki-mcp-call.mjs <tool_name> '<json_args>'
 *   echo '<json_args>' | node ~/.openwiki-kit/openwiki-mcp-call.mjs <tool_name>
 */

import { spawn } from "node:child_process";
import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { createConnection, createServer } from "node:net";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

const uid = typeof process.getuid === "function" ? process.getuid() : "user";
const SOCK_PATH = join(tmpdir(), `openwiki-mcp-bridge-${uid}.sock`);
const IDLE_TIMEOUT_MS = 10 * 60 * 1000;

if (process.argv[2] === "--daemon") {
  runDaemon();
} else {
  runClient();
}

function runDaemon() {
  const localBin = join(homedir(), ".local", "bin", "openwiki");
  const command = existsSync(localBin) ? localBin : "openwiki";

  const child = spawn(command, ["mcp", "--host", "bob"], {
    stdio: ["pipe", "pipe", "pipe"],
  });

  let stdoutBuf = "";
  let nextId = 2;
  let initialized = false;
  const pending = new Map();
  const initQueue = [];
  let idleTimer = null;

  function resetIdle() {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      cleanupAndExit(0);
    }, IDLE_TIMEOUT_MS);
  }

  function cleanupAndExit(code = 0) {
    try {
      if (existsSync(SOCK_PATH)) unlinkSync(SOCK_PATH);
    } catch {}
    try {
      child.kill();
    } catch {}
    process.exit(code);
  }

  function sendToChild(msg) {
    child.stdin.write(JSON.stringify(msg) + "\n");
  }

  function forwardCall(toolName, args, socket) {
    const id = nextId++;
    pending.set(id, { socket, toolName });
    sendToChild({
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: { name: toolName, arguments: args },
    });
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
        sendToChild({ jsonrpc: "2.0", method: "notifications/initialized" });
        while (initQueue.length > 0) {
          const item = initQueue.shift();
          forwardCall(item.toolName, item.args, item.socket);
        }
      } else if (msg.id != null && pending.has(msg.id)) {
        const { socket, toolName } = pending.get(msg.id);
        pending.delete(msg.id);
        try {
          socket.end(JSON.stringify(msg) + "\n");
        } catch {}
        if (toolName === "openwiki_finish" && !msg.error && !msg.result?.isError) {
          setTimeout(() => cleanupAndExit(0), 200);
        }
      }
    }
  });

  child.on("exit", () => cleanupAndExit(1));
  process.on("SIGTERM", () => cleanupAndExit(0));
  process.on("SIGINT", () => cleanupAndExit(0));

  try {
    if (existsSync(SOCK_PATH)) unlinkSync(SOCK_PATH);
  } catch {}

  const server = createServer((socket) => {
    resetIdle();
    let reqBuf = "";
    socket.on("data", (chunk) => {
      reqBuf += chunk.toString();
      const idx = reqBuf.indexOf("\n");
      if (idx === -1) return;
      const line = reqBuf.slice(0, idx).trim();
      reqBuf = reqBuf.slice(idx + 1);
      if (!line) return;
      let req;
      try {
        req = JSON.parse(line);
      } catch (err) {
        socket.end(JSON.stringify({ error: { message: err.message } }) + "\n");
        return;
      }
      if (!initialized) {
        initQueue.push({ toolName: req.toolName, args: req.args, socket });
      } else {
        forwardCall(req.toolName, req.args, socket);
      }
    });
  });

  server.listen(SOCK_PATH, () => {
    resetIdle();
    sendToChild({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "openwiki-kit-caller", version: "1.0.0" },
      },
    });
  });
}

function connectAndSend(toolName, args) {
  return new Promise((resolve, reject) => {
    const client = createConnection(SOCK_PATH, () => {
      client.write(JSON.stringify({ toolName, args }) + "\n");
    });
    let data = "";
    client.on("data", (chunk) => {
      data += chunk.toString();
    });
    client.on("end", () => {
      try {
        resolve(JSON.parse(data.trim()));
      } catch (err) {
        reject(new Error(`Invalid daemon response: ${err.message}`));
      }
    });
    client.on("error", reject);
  });
}

async function ensureDaemonAndCall(toolName, args) {
  try {
    return await connectAndSend(toolName, args);
  } catch {
    try {
      if (existsSync(SOCK_PATH)) unlinkSync(SOCK_PATH);
    } catch {}

    const daemon = spawn(process.execPath, [process.argv[1], "--daemon"], {
      detached: true,
      stdio: "ignore",
    });
    daemon.unref();

    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 100));
      if (existsSync(SOCK_PATH)) {
        try {
          return await connectAndSend(toolName, args);
        } catch {
          // retry while socket initializes
        }
      }
    }
    throw new Error("Timed out waiting for openwiki MCP bridge daemon");
  }
}

async function runClient() {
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

  try {
    const msg = await ensureDaemonAndCall(toolName, args);
    if (msg.error) {
      console.error(JSON.stringify(msg.error, null, 2));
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

    process.exit(msg.result?.isError ? 1 : 0);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
