// `npm run dev`: installs whatever is missing, then starts the backend and frontend together.
// Uses only Node's own modules, so it works before anything is installed, on Mac, Linux and Windows.

import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const FRONTEND_PORT = 5180;
const BACKEND_PORT = 8780;
const url = `http://localhost:${FRONTEND_PORT}`;

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", shell: true });
  if (result.status !== 0) {
    console.error(`\n"${command} ${args.join(" ")}" failed. See the messages above.`);
    process.exit(result.status ?? 1);
  }
}

const major = Number(process.versions.node.split(".")[0]);
if (major < 24) {
  console.warn(
    `Node ${process.versions.node} is older than Support needs. Install Node 24 or later from https://nodejs.org.`,
  );
}

if (spawnSync("uv", ["--version"], { shell: true, stdio: "ignore" }).status !== 0) {
  console.error(
    "uv isn't installed. Install it from https://docs.astral.sh/uv/getting-started/installation/ and run npm run dev again.",
  );
  process.exit(1);
}

if (!existsSync(join(root, "node_modules", "vite")) && !existsSync(join(root, "frontend", "node_modules", "vite"))) {
  console.log("Installing the frontend's packages. This only happens the first time.");
  run("npm", ["install"]);
}
run("uv", ["sync", "--quiet"]);

const children = [];

function start(name, command, args, env = {}) {
  const child = spawn(command, args, {
    cwd: root,
    shell: true,
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const prefix = `[${name}] `;
  const write = (stream) => (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) if (line.trim()) stream.write(prefix + line + "\n");
  };
  child.stdout.on("data", write(process.stdout));
  child.stderr.on("data", write(process.stderr));
  child.on("exit", (code) => {
    if (!stopping) {
      console.error(`${prefix}stopped (exit code ${code}). Stopping Support.`);
      stop(code ?? 1);
    }
  });
  children.push(child);
}

let stopping = false;
function stop(code = 0) {
  stopping = true;
  for (const child of children) {
    if (child.exitCode === null) {
      if (process.platform === "win32")
        spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      else child.kill("SIGTERM");
    }
  }
  setTimeout(() => process.exit(code), 300);
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

start("backend", "uv", [
  "run",
  "uvicorn",
  "app.main:app",
  "--app-dir",
  "backend",
  "--host",
  "127.0.0.1",
  "--port",
  String(BACKEND_PORT),
  "--reload",
  "--reload-dir",
  "backend",
]);
start("frontend", "npm", ["run", "dev", "-w", "frontend"], { SUPPORT_BACKEND_PORT: String(BACKEND_PORT) });

async function ready(address) {
  try {
    return (await fetch(address)).ok;
  } catch {
    return false;
  }
}

for (let i = 0; i < 120 && !stopping; i++) {
  if ((await ready(`http://127.0.0.1:${BACKEND_PORT}/api/health`)) && (await ready(url))) {
    console.log(`\n  Accountable Support is running at ${url}\n  Press Ctrl+C to stop.\n`);
    break;
  }
  await new Promise((resolve) => setTimeout(resolve, 500));
}
