import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");

/**
 * 递归收集一个 .astro 文件在 frontmatter 里 import 的本地 .astro 组件。
 *
 * 已知局限（刻意保持简单）：
 * - 正则只认 `from "./..."` 的相对导入；若未来改用别名（@/components/...）
 *   会被静默漏掉，需同步扩展此处的匹配。
 * - frontmatter 匹配假设 `---` 紧贴行首且文件无 BOM；本仓库由 Prettier
 *   统一格式化，该前提成立。
 */
async function componentImports(file: string, seen = new Set<string>()): Promise<Set<string>> {
  const source = await readFile(file, "utf8");
  const frontmatter = source.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  for (const match of frontmatter.matchAll(/from\s+["'](\.[^"']+)["']/g)) {
    const full = resolve(dirname(file), match[1]!);
    if (!full.endsWith(".astro") || seen.has(full)) continue;
    seen.add(full);
    await componentImports(full, seen);
  }
  return seen;
}

/**
 * 不产出类名的组件：Head.astro 只组装 <head> 元标签，模板里没有任何 class，
 * 登记 @source 只是空扫描（见 404.css 里的注释）。
 * 若未来它开始输出 class，必须把它移出这份豁免，否则会静默丢样式。
 */
const NO_CLASS_COMPONENTS = new Set([resolve(root, "src/components/Head.astro")]);

/**
 * 404 走独立的 Tailwind 入口（source(none)），组件类名必须显式登记，
 * 否则产物里 style 少几条、页面静默丢样式——构建完全不会报错。
 */
test("404 引用的组件都登记在 404.css 的 @source 里", async () => {
  const used = await componentImports(resolve(root, "src/pages/404.astro"));
  const css = await readFile(resolve(root, "src/styles/404.css"), "utf8");
  const sources = [...css.matchAll(/@source\s+"([^"]+)"/g)].map((match) =>
    resolve(root, "src/styles", match[1]!)
  );

  for (const file of used) {
    if (NO_CLASS_COMPONENTS.has(file)) continue;
    assert.ok(
      sources.includes(file),
      `${relative(root, file)} 被 404 引用，但没写进 src/styles/404.css 的 @source`
    );
  }
});

test("404.css 的扫描清单包含页面自身，且不是空清单", async () => {
  const css = await readFile(resolve(root, "src/styles/404.css"), "utf8");
  const sources = [...css.matchAll(/@source\s+"([^"]+)"/g)].map((match) =>
    resolve(root, "src/styles", match[1]!)
  );

  assert.ok(sources.includes(resolve(root, "src/pages/404.astro")));
  assert.ok(sources.length > 1);
});
