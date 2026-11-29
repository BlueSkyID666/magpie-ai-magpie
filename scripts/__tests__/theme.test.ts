import test from "node:test";
import assert from "node:assert/strict";
import { MODES, STORAGE_KEY, THEMES, nextMode, themeById } from "../../src/lib/theme.ts";
import { themeBootScript } from "../../src/lib/theme-boot.ts";

test("注册表：只有浅色与深色两套", () => {
  assert.deepEqual(
    THEMES.map((theme) => theme.id),
    ["light", "dark"]
  );
});

test("循环顺序：跟随系统 → 浅色 → 深色 → 跟随系统", () => {
  assert.equal(nextMode("system"), "light");
  assert.equal(nextMode("light"), "dark");
  assert.equal(nextMode("dark"), "system");
  assert.equal(nextMode("unknown"), "system");
});

test("三种模式：跟随系统 / 浅色 / 深色", () => {
  assert.deepEqual(
    MODES.map((mode) => mode.id),
    ["system", "light", "dark"]
  );
  assert.deepEqual(
    MODES.map((mode) => mode.label),
    ["跟随系统", "浅色", "深色"]
  );
});

test("已知主题按 id 取回", () => {
  assert.equal(themeById("light").id, "light");
  assert.equal(themeById("dark").id, "dark");
});

test("未知主题（含已下线的纸色/夜色）回退到浅色", () => {
  assert.equal(themeById("nope").id, "light");
  assert.equal(themeById("paper").id, "light");
  assert.equal(themeById("midnight").id, "light");
  assert.equal(themeById(null).id, "light");
});

test("引导脚本：含全部主题与存储键，且两次生成逐字节一致（CSP 哈希的前提）", () => {
  const first = themeBootScript();
  const second = themeBootScript();
  assert.equal(first, second);
  assert.ok(first.includes(STORAGE_KEY));
  for (const theme of THEMES) {
    assert.ok(first.includes(`"${theme.id}"`), `缺少主题 ${theme.id}`);
    assert.ok(first.includes(theme.metaColor), `缺少 ${theme.id} 的 meta 颜色`);
  }
  assert.ok(first.includes('classList.add("js")'));
});
