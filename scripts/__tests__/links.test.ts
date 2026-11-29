import test from "node:test";
import assert from "node:assert/strict";
import { classifyStatus, collectUrls, isKnownRestricted } from "../lib/links.ts";

test("按顺序收集并去重 URL", () => {
  const project = {
    index: { sections: ["a", "b"] },
    sections: new Map([
      ["a", { items: [{ url: "https://example.com/a" }, { url: "https://example.com/a" }] }],
      ["b", { items: [{ url: "https://example.com/b" }, { url: 42 }] }]
    ])
  };

  assert.deepEqual(collectUrls(project), ["https://example.com/a", "https://example.com/b"]);
});

test("缺失分类不会中断收集", () => {
  const project = {
    index: { sections: ["missing", "a"] },
    sections: new Map([["a", { items: [{ url: "https://example.com/a" }] }]])
  };

  assert.deepEqual(collectUrls(project), ["https://example.com/a"]);
});

test("状态码分类", () => {
  assert.equal(classifyStatus(200), "ok");
  assert.equal(classifyStatus(204), "ok");
  assert.equal(classifyStatus(301), "ok");
  assert.equal(classifyStatus(403), "blocked");
  assert.equal(classifyStatus(401), "blocked");
  assert.equal(classifyStatus(405), "blocked");
  assert.equal(classifyStatus(429), "blocked");
  assert.equal(classifyStatus(404), "broken");
  assert.equal(classifyStatus(410), "broken");
  assert.equal(classifyStatus(500), "error");
  assert.equal(classifyStatus(0), "error");
});

test("状态码分类的边界值", () => {
  /* ok 上界（399）与 broken 下界（404）之间按既有语义归 error：
     blocked 只收明确的反爬清单（401/403/405/429），其余 4xx 不猜意图 */
  assert.equal(classifyStatus(399), "ok");
  assert.equal(classifyStatus(400), "error");
  assert.equal(classifyStatus(418), "error");
  assert.equal(classifyStatus(408), "error");
  assert.equal(classifyStatus(599), "error");
  assert.equal(classifyStatus(-1), "error");
});

test("已知受限域名匹配含子域名", () => {
  const hosts = ["platform.openai.com", "huggingface.co"];

  assert.equal(isKnownRestricted("https://platform.openai.com/docs/models", hosts), true);
  assert.equal(isKnownRestricted("https://cdn.huggingface.co/learn", hosts), true);
  assert.equal(isKnownRestricted("https://notopenai.com", hosts), false);
  assert.equal(isKnownRestricted("not a url", hosts), false);
});

test("已知受限域名两侧 www 前缀归一", () => {
  /* 配置写 www 形态、URL 用裸域（或反之）都能命中 */
  assert.equal(isKnownRestricted("https://canva.com/x", ["www.canva.com"]), true);
  assert.equal(isKnownRestricted("https://www.canva.com/", ["canva.com"]), true);
  assert.equal(isKnownRestricted("https://cdn.canva.com/", ["canva.com"]), true);
});

test("index / items 形状异常时安全跳过", () => {
  assert.deepEqual(collectUrls({ index: {}, sections: new Map() }), []);
  assert.deepEqual(
    collectUrls({ index: { sections: ["a"] }, sections: new Map([["a", { items: "x" }]]) }),
    []
  );
});
