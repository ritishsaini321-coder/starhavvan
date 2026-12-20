import { spawn } from "node:child_process";

const server = spawn("npx", ["tsx", "server/index.ts"], { stdio: "inherit" });
const client = spawn("npx", ["vite", "--host", "127.0.0.1"], { stdio: "inherit" });

function stop() {
  server.kill();
  client.kill();
  process.exit(0);
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
