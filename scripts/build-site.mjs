#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { loadProject } from "./lib/io.mjs";
import { validateOrExit } from "./lib/schema.mjs";
import { renderSite } from "./lib/site.mjs";

const root = resolve(import.meta.dirname, "..");
const outDir = join(root, "dist");

/* Tailwind CLI（devDependency）。两次调用：
   1. 主站样式：扫描全仓库标记 → dist/assets/style.css
   2. 404 样式：只扫描 web/404.html → 内联进 dist/404.html（保持零请求单文件）
   同样的输入与依赖版本得到逐字节相同的输出，构建是确定性的。 */
const tailwindBin = join(root, "node_modules", "@tailwindcss", "cli", "dist", "index.mjs");

/** @param {string[]} args */
const runTailwind = (args) => {
  const result = spawnSync(process.execPath, [tailwindBin, ...args], { stdio: "inherit" });
  if (result.status !== 0) {
    process.exitCode = 1;
    throw new Error(`tailwindcss 构建失败（退出码 ${result.status}）`);
  }
};

const project = await loadProject(root);
validateOrExit(project, "站点");

const template = await readFile(join(root, "web/template.html"), "utf8");
const html = renderSite(project, template);

await rm(outDir, { recursive: true, force: true });
await mkdir(join(outDir, "assets"), { recursive: true });

/* 1. 页面 */
await writeFile(join(outDir, "index.html"), html);

/* 2. 主站样式（Tailwind 编译产物） */
runTailwind(["-i", join(root, "web/assets/style.css"), "-o", join(outDir, "assets/style.css")]);

/* 3. 静态资源：源目录里的构建入口（style.css/404.css/theme.css）不进产物 */
for (const name of ["favicon.svg", "app.js", "theme.js"]) {
  await cp(join(root, "web/assets", name), join(outDir, "assets", name));
}

/* 4. 404：单独编译后内联，产物仍是零请求单文件 */
const inlineCssPath = join(outDir, "assets", "404-inline.css");
runTailwind(["-i", join(root, "web/assets/404.css"), "-o", inlineCssPath]);
const inlineCss = await readFile(inlineCssPath, "utf8");
await rm(inlineCssPath, { force: true });
const source404 = await readFile(join(root, "web/404.html"), "utf8");
if (!source404.includes("<!-- INLINE_CSS -->")) {
  process.exitCode = 1;
  throw new Error("web/404.html 缺少 <!-- INLINE_CSS --> 内联标记");
}
await writeFile(
  join(outDir, "404.html"),
  source404.replace("<!-- INLINE_CSS -->", `<style>\n${inlineCss}</style>`)
);

console.log(`✓ 已生成 dist/（${project.sections.size} 个章节，Tailwind CSS v4）。`);
