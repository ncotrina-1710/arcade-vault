// Hook PostToolUse (Write|Edit): formatea con Prettier y pasa ESLint al archivo tocado.
// Si ESLint deja errores, sale con código 2 para que Claude los reciba y los corrija.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const ESLINT_EXTS = new Set([".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"]);
const IGNORED_DIRS = ["node_modules", ".next", "references"];

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  process.exit(0);
}

const filePath = input?.tool_input?.file_path;
if (!filePath || !existsSync(filePath)) process.exit(0);

const projectDir = path.resolve(
  process.env.CLAUDE_PROJECT_DIR || process.cwd(),
);
const absFile = path.resolve(filePath);
const rel = path.relative(projectDir, absFile);

// Solo archivos dentro del proyecto y fuera de carpetas ignoradas.
if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) process.exit(0);
if (rel.split(path.sep).some((part) => IGNORED_DIRS.includes(part)))
  process.exit(0);

// Ejecuta los CLI locales directamente con Node (mucho más rápido que npx en Windows).
const BINS = {
  prettier: path.join(
    projectDir,
    "node_modules",
    "prettier",
    "bin",
    "prettier.cjs",
  ),
  eslint: path.join(projectDir, "node_modules", "eslint", "bin", "eslint.js"),
};

const run = (tool, args) =>
  spawnSync(process.execPath, [BINS[tool], ...args], {
    cwd: projectDir,
    encoding: "utf8",
  });

// 1) Prettier: --ignore-unknown omite los tipos de archivo que no soporta.
const prettier = run("prettier", ["--write", "--ignore-unknown", absFile]);
if (prettier.status !== 0) {
  process.stderr.write(
    `Prettier falló en ${rel}:\n${prettier.stderr || prettier.stdout}`,
  );
  process.exit(2);
}

// 2) ESLint solo para JS/TS.
if (ESLINT_EXTS.has(path.extname(absFile).toLowerCase())) {
  const eslint = run("eslint", ["--fix", "--no-warn-ignored", absFile]);
  if (eslint.status !== 0) {
    process.stderr.write(
      `ESLint encontró errores en ${rel} que no pudo corregir automáticamente:\n${eslint.stdout}${eslint.stderr}`,
    );
    process.exit(2);
  }
}

process.exit(0);
