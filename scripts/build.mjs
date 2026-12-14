import { cpSync, existsSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(pkgRoot, "dist");

function findTscJs() {
  const candidates = [
    path.join(pkgRoot, "node_modules", "typescript", "bin", "tsc"),
    path.resolve(pkgRoot, "..", "..", "hyperstudio-web", "node_modules", "typescript", "bin", "tsc"),
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return null;
}

function runTsc(args) {
  const tscJs = findTscJs();
  if (tscJs) {
    execFileSync(process.execPath, [tscJs, ...args], { stdio: "inherit" });
  } else {
    execFileSync("npx", ["tsc", ...args], { stdio: "inherit", shell: true });
  }
}

rmSync(distDir, { recursive: true, force: true });

// 1. Emit ESM + .d.ts into dist/
runTsc([
  "-p",
  path.join(pkgRoot, "tsconfig.json"),
  "--module",
  "ES2022",
  "--moduleResolution",
  "Bundler",
  "--outDir",
  distDir,
  "--declaration",
  "true",
]);
cpSync(path.join(distDir, "index.js"), path.join(distDir, "index.mjs"));
rmSync(path.join(distDir, "index.js"));

// 2. Emit CJS into dist/.cjs-tmp then copy index.cjs
const cjsTmp = path.join(distDir, ".cjs-tmp");
runTsc([
  "-p",
  path.join(pkgRoot, "tsconfig.json"),
  "--module",
  "CommonJS",
  "--moduleResolution",
  "Node",
  "--outDir",
  cjsTmp,
  "--declaration",
  "false",
]);
cpSync(path.join(cjsTmp, "index.js"), path.join(distDir, "index.cjs"));
rmSync(cjsTmp, { recursive: true, force: true });

console.log("BUILD_OK: onyxcine-pdf -> dist/index.{mjs,cjs,d.ts}");
