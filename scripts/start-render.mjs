import { spawn } from "node:child_process";

const children = [
  spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", process.env.PORT || "10000"], { stdio: "inherit" }),
  spawn(process.execPath, ["--import", "tsx", "worker.ts"], { stdio: "inherit" }),
];

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) if (child.exitCode === null) child.kill("SIGTERM");
}
for (const child of children) {
  child.on("error", (error) => { console.error(error); stop(1); });
  child.on("exit", (code) => { if (!stopping) stop(code || 1); });
}
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => stop(0));
