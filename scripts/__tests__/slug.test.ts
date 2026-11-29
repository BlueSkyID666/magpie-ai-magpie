import test from "node:test";
import assert from "node:assert/strict";
import { createSlugger, slugify } from "../lib/slug.ts";

test("中文标题保留可读性", () => {
  assert.equal(slugify("AI 编程助手"), "ai-编程助手");
});

test("大小写与连续空格归一", () => {
  assert.equal(slugify("Local   Inference"), "local-inference");
});

test("移除标点与 emoji", () => {
  assert.equal(slugify("工具 & 资源 🤖"), "工具-资源");
});

test("重复标题依次追加序号", () => {
  const slug = createSlugger();
  assert.equal(slug("工具"), "工具");
  assert.equal(slug("工具"), "工具-1");
  assert.equal(slug("工具"), "工具-2");
});

test("后缀与字面标题撞车时继续顺延", () => {
  const slug = createSlugger();
  assert.equal(slug("工具"), "工具");
  assert.equal(slug("工具-1"), "工具-1");
  assert.equal(slug("工具"), "工具-2");
});

test("全角字符先做 NFKC 归一", () => {
  assert.equal(slugify("ＡＢＣ　工具"), "abc-工具");
});

test("纯符号标题的 slug 兜底为 section 且可去重", () => {
  assert.equal(slugify("!!!"), "");
  const slug = createSlugger();
  assert.equal(slug("!!!"), "section");
  assert.equal(slug("!!!"), "section-1");
  /* 与真实存在的 section 标题互不串号 */
  assert.equal(slug("section"), "section-2");
});
