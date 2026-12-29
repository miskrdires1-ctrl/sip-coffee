// OpenNext's copyTracedFiles() recreates pnpm-style symlinks with symlinkSync, which throws
// EPERM on Windows unless Developer Mode / admin rights are available. On win32 this patch
// falls back to a recursive copy, and handles traced directory entries with cpSync as well.
// It is idempotent and only touches the installed @opennextjs/aws build helper.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = path.join(root, "node_modules", "@opennextjs", "aws", "dist", "build", "copyTracedFiles.js");

if (!existsSync(target)) {
  console.log("[fix-opennext-win] @opennextjs/aws not installed yet — nothing to patch");
  process.exit(0);
}

let src = readFileSync(target, "utf8");
const marker = "OPENNEXT_WIN_COPY_FALLBACK";
if (src.includes(marker)) {
  console.log("[fix-opennext-win] already applied");
  process.exit(0);
}

const edits = [
  [
    'import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, readlinkSync, statSync, symlinkSync, writeFileSync, } from "node:fs";',
    'import { chmodSync, copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, statSync, symlinkSync, writeFileSync, } from "node:fs"; // OPENNEXT_WIN_COPY_FALLBACK',
  ],
  [
    `        if (symlink) {
            try {
                symlinkSync(symlink, to);
            }
            catch (e) {
                if (e.code !== "EEXIST") {
                    throw e;
                }
            }
        }`,
    `        if (symlink) {
            try {
                symlinkSync(symlink, to);
            }
            catch (e) {
                if (e.code !== "EEXIST") {
                    if (process.platform === "win32") {
                        cpSync(path.resolve(path.dirname(from), symlink), to, { recursive: true });
                    }
                    else {
                        throw e;
                    }
                }
            }
        }`,
  ],
  [
    `            try {
                copyFileAndMakeOwnerWritable(from, to);
            }`,
    `            try {
                if (lstatSync(from).isDirectory()) {
                    cpSync(from, to, { recursive: true });
                }
                else {
                    copyFileAndMakeOwnerWritable(from, to);
                }
            }`,
  ],
];

for (const [from, to] of edits) {
  if (!src.includes(from)) {
    console.error("[fix-opennext-win] unexpected copyTracedFiles.js shape — patch skipped");
    process.exit(1);
  }
  src = src.replace(from, to);
}

writeFileSync(target, src);
console.log("[fix-opennext-win] patched copyTracedFiles.js for Windows");
