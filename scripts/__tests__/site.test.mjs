import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { escapeHtml, hostOf, hueOf, initialOf, siteOf, siteUrl } from "../lib/site.mjs";

/* 渲染已由 Astro 组件承担；纯工具函数仍是数据链的共享底座，保留单测。
   产物级断言在 check:all 的 build-site 之后执行（dist 已生成）。 */

test("escapeHtml 覆盖五个特殊字符", () => {
  assert.equal(escapeHtml("&<>\"'"), "&amp;&lt;&gt;&quot;&#39;");
});

test("无 site 时按仓库推导 Pages 地址", () => {
  assert.equal(siteUrl({ repo: "ai-magpie/magpie" }), "https://ai-magpie.github.io/magpie/");
  assert.equal(siteUrl({ repo: "a/b", site: "https://x.dev/" }), "https://x.dev/");
});

test("单字块首字优先拉丁字母", () => {
  assert.equal(initialOf("OpenAI GPT"), "O");
  assert.equal(initialOf("阿里 Qwen"), "Q");
  assert.equal(initialOf("快手 Kling"), "K");
  assert.equal(initialOf("本地推理"), "本");
});

test("色相档位稳定且落在 0..7", () => {
  for (const name of ["OpenAI GPT", "阿里 Qwen", "DeepSeek", "a", "很长很长的中文名字"]) {
    const step = hueOf(name);
    assert.ok(Number.isInteger(step));
    assert.ok(step >= 0 && step <= 7);
    assert.equal(hueOf(name), step);
  }
});

test("站点列去掉 www 与子域，保留两级后缀", () => {
  assert.equal(hostOf("https://www.Docs.Example.com/x"), "docs.example.com");
  assert.equal(siteOf("https://docs.example.com/x"), "example.com");
  assert.equal(siteOf("https://platform.openai.com/docs/models"), "openai.com");
  assert.equal(siteOf("https://registry.modelcontextprotocol.io/"), "modelcontextprotocol.io");
  assert.equal(siteOf("https://www.bbc.co.uk/news"), "bbc.co.uk");
  assert.equal(siteOf("不是链接"), "");
});

test("产物：主页面结构与安全基线（依赖先跑 site 构建）", async () => {
  const html = await readFile(resolve(import.meta.dirname, "../../dist/index.html"), "utf8");

  assert.ok(/^<!doctype html>/i.test(html));
  assert.ok(html.includes("<title>Magpie · AI 工具与资源清单</title>"));
  assert.ok(html.includes('rel="canonical"'));
  assert.ok((html.match(/class="row /g) ?? []).length > 100);
  assert.ok(html.includes("data-search="));
  assert.ok(html.includes("（在新标签页打开"));
  /* CSP 基线：无内联样式、无内联脚本、无第三方资源 */
  assert.doesNotMatch(html, /\sstyle="/);
  assert.doesNotMatch(html, /<style[\s>]/);
  assert.doesNotMatch(html, /<script[^>]+src="https?:/);
});

test("产物：404 保持单文件且无外链样式", async () => {
  const html = await readFile(resolve(import.meta.dirname, "../../dist/404.html"), "utf8");

  assert.ok(html.includes("出错啦！您访问的页面找不到了。"));
  assert.ok(html.includes("<style>"));
  assert.ok(!html.includes('rel="stylesheet"'));
});
