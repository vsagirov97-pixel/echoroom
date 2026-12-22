// Runs before a hosted build: broken code is never published, the previous version stays online.
// Only checks that need neither a database nor a browser, side by side, to keep deploys fast
// (types are checked by `next build` itself; the full set runs in GitHub Actions).
import { spawn } from "node:child_process";

const run = (name, args) =>
  new Promise((resolve) => {
    let out = "";
    const p = spawn("npx", args, { stdio: ["ignore", "pipe", "pipe"] });
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (out += d));
    p.on("error", (e) => resolve({ name, ok: false, out: String(e) }));
    p.on("close", (code) => resolve({ name, ok: code === 0, out }));
  });

const results = await Promise.all([run("lint", ["eslint"]), run("unit tests", ["vitest", "run", "--project", "unit"])]);
for (const r of results) console.log(`[verify] ${r.name}: ${r.ok ? "OK" : `FAILED\n${r.out}`}`);
if (results.some((r) => !r.ok)) process.exit(1);
