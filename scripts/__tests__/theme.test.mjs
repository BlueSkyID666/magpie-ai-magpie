import test from "node:test";
import assert from "node:assert/strict";
import { STORAGE_KEY, THEMES, themeById, toggleTarget } from "../../src/lib/theme.js";
import { themeBootScript } from "../../src/lib/theme-boot.js";

test("注册表：只有浅色与深色两套", () => {
  assert.deepEqual(
    THEMES.map((theme) => theme.id),
    ["light", "dark"]
  );
});

test("二态切换：深色 → 浅色，其余 → 深色", () => {
  assert.equal(toggleTarget("light"), "dark");
  assert.equal(toggleTarget("dark"), "light");
  assert.equal(toggleTarget("unknown"), "dark");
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
