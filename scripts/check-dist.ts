#!/usr/bin/env node
import { resolve } from "node:path";
import { checkDist } from "./lib/dist-invariants.ts";

/* 默认检查 dist；可传自定义目录（相对 cwd），便于 CI 复用同一脚本检查其他产物。 */
const custom = process.argv.slice(2).find((arg) => !arg.startsWith("-"));
const outDir = custom ? resolve(custom) : resolve(import.meta.dirname, "..", "dist");
const { errors, notes } = await checkDist(outDir, { requireCsp: true });

for (const note of notes) console.log(`· ${note}`);

if (errors.length > 0) {
  console.error(`\n✗ dist 产物契约未通过（${errors.length} 项）：`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log("✓ dist 产物契约通过。");
