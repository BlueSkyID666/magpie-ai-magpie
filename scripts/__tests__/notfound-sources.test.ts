import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");

/** 递归收集一个 .astro 文件在 frontmatter 里 import 的本地 .astro 组件。 */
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
