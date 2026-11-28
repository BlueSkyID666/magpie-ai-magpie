import test from "node:test";
import assert from "node:assert/strict";
import { STORAGE_KEY, THEMES, themeById, toggleTarget } from "../../src/lib/theme.js";
import { themeBootScript } from "../../src/lib/theme-boot.js";

test("注册表：四套主题 + 跟随系统，顺序即面板顺序", () => {
  assert.deepEqual(
    THEMES.map((theme) => theme.id),
    [null, "light", "paper", "dark", "midnight"]
  );
});

test("二态切换：浅色系 → 深色，深色系 → 浅色", () => {
  assert.equal(toggleTarget("light"), "dark");
  assert.equal(toggleTarget("paper"), "dark");
  assert.equal(toggleTarget("dark"), "light");
  assert.equal(toggleTarget("midnight"), "light");
});

test("未知主题回退到跟随系统", () => {
  assert.equal(themeById("nope").id, null);
  assert.equal(themeById(null).id, null);
  assert.equal(themeById(undefined).id, null);
});

test("引导脚本：含全部主题与存储键，且两次生成逐字节一致（CSP 哈希的前提）", () => {
  const first = themeBootScript();
  const second = themeBootScript();
  assert.equal(first, second);
  assert.ok(first.includes(STORAGE_KEY));
  for (const theme of THEMES.filter((item) => item.id !== null)) {
    assert.ok(first.includes(`"${theme.id}"`), `缺少主题 ${theme.id}`);
    assert.ok(first.includes(theme.metaColor), `缺少 ${theme.id} 的 meta 颜色`);
  }
  assert.ok(first.includes('classList.add("js")'));
});
