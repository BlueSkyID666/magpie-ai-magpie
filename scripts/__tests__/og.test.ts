import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

/* 分享图是静态二进制，构建不会重新生成：守住三处契约——PNG 本体（1200×630、
   轻量、完整签名）、Head.astro 里硬编码的尺寸声明、assets/og/og.png →
   public/og.png 的复制步骤——避免漏拷、换图后尺寸不符、或只改一侧常量。 */
const root = resolve(import.meta.dirname, "../..");
const sourcePath = resolve(root, "assets/og/og.png");
const publicPath = resolve(root, "public/og.png");

test("分享图是 1200×630 的 PNG", async () => {
  const buf = await readFile(publicPath);
  assert.equal(buf.subarray(0, 4).toString("hex"), "89504e47");
  assert.equal(buf.readUInt32BE(16), 1200);
  assert.equal(buf.readUInt32BE(20), 630);
  assert.ok(buf.length < 500_000, "分享图应保持轻量（当前 < 500 KB）");
});

test("Head.astro 硬编码的 og:image 尺寸与图一致", async () => {
  const head = await readFile(resolve(root, "src/components/Head.astro"), "utf8");
  /* 常量与 PNG 只改一侧时社交卡片会静默变形，两边都要有人拦 */
  assert.ok(head.includes('content="1200"'), "og:image:width 声明应为 1200");
  assert.ok(head.includes('content="630"'), "og:image:height 声明应为 630");
});

test("assets/og/og.png 与 public/og.png 字节一致", async () => {
  const [source, published] = await Promise.all([readFile(sourcePath), readFile(publicPath)]);
  assert.ok(source.equals(published), "重新导出后忘了复制到 public/og.png");
});
