import test from "node:test";
import assert from "node:assert/strict";
import { renderReadme, type RenderInput } from "../lib/render.ts";

const section = {
  id: "tools",
  title: "工具",
  description: "本节说明。",
  items: [{ name: "A [beta]", url: "https://example.com/a(b)", description: "示例工具。" }]
};

const project: RenderInput = {
  meta: {
    title: "Magpie",
    tagline: "一句话。",
    description: "开篇说明。",
    repo: "ai-magpie/magpie",
    license: "MIT",
    contributing: "欢迎提交 PR。"
  },
  index: { sections: ["tools"] },
  sections: new Map([["tools", section]])
};

test("渲染生成标记、目录、分类与工具", () => {
  const md = renderReadme(project);

  assert.ok(md.startsWith("<!-- 本文件由 scripts/build.ts"));
  assert.match(md, /^# Magpie$/m);
  assert.match(md, /- \[工具\]\(#工具\)/);
  assert.ok(md.includes("- [A \\[beta\\]](https://example.com/a%28b%29) — 示例工具。"));
  /* 维护信号：收录总数来自数据本身 */
  assert.match(md, /收录 1 个工具/);
  assert.match(md, /## 贡献/);
  assert.match(md, /## 许可/);
});

test("输出确定且以单个换行结尾", () => {
  const md = renderReadme(project);

  assert.equal(md, renderReadme(project));
  assert.ok(md.endsWith("\n"));
  assert.ok(!md.endsWith("\n\n"));
});

test("不写生成时间戳", () => {
  assert.doesNotMatch(renderReadme(project), /\d{4}-\d{2}-\d{2}/);
});

test("meta.updated 存在时渲染数据更新日期（数据驱动，非构建时间）", () => {
  const md = renderReadme({
    ...project,
    meta: { ...project.meta, updated: "2026-11-28" }
  });

  assert.ok(md.includes("数据更新 2026-11-28"));
});

test("块级正文保留代码段反引号，但列表项描述仍全量转义", () => {
  const md = renderReadme({
    ...project,
    meta: { ...project.meta, contributing: "提交前运行 `npm run format`。" }
  });

  /* contributing 里的代码段保持样式，不转成字面反引号 */
  assert.ok(md.includes("提交前运行 `npm run format`。"));
  /* 列表项描述的反引号仍被转义，防止打断列表结构 */
  const item = {
    ...project,
    sections: new Map([
      ["tools", { ...section, items: [{ ...section.items[0]!, description: "运行 `x` 工具。" }] }]
    ])
  };
  assert.ok(renderReadme(item).includes("运行 \\`x\\` 工具。"));
});

test("段首的块级结构标记被中和，不会变成标题/引用/列表", () => {
  for (const [raw, expected] of [
    ["# 不是标题", "\\# 不是标题"],
    ["> 不是引用", "\\> 不是引用"],
    ["- 不是列表", "\\- 不是列表"],
    ["1. 不是列表", "1\\. 不是列表"]
  ] as const) {
    const md = renderReadme({
      ...project,
      sections: new Map([["tools", { ...section, description: raw }]])
    });
    assert.ok(md.includes(expected), `段首「${raw}」应被中和`);
  }
});

test("段首带前导空格的块级标记同样被中和", () => {
  /* CommonMark 允许标记前有 1-3 个空格，转义符要插在空白与标记之间 */
  for (const [raw, expected] of [
    [" - 不是列表", " \\- 不是列表"],
    ["  > 不是引用", "  \\> 不是引用"],
    ["  1. 不是列表", "  1\\. 不是列表"]
  ] as const) {
    const md = renderReadme({
      ...project,
      sections: new Map([["tools", { ...section, description: raw }]])
    });
    assert.ok(md.includes(expected), `段首「${raw}」应被中和`);
  }
});

test("tagline 属块级正文：反引号代码段保持样式", () => {
  const md = renderReadme({
    ...project,
    meta: { ...project.meta, tagline: "一份 `Magpie` 清单。" }
  });

  assert.ok(md.includes("> 一份 `Magpie` 清单。"));
});

test("空分类给出提示而非静默消失", () => {
  const empty = {
    ...project,
    sections: new Map([["tools", { ...section, items: [] }]])
  };

  const md = renderReadme(empty);
  assert.match(md, /## 工具/);
  assert.match(md, /暂无收录/);
});

test("meta.site 存在时顶部渲染在线浏览链接", () => {
  const md = renderReadme({
    ...project,
    meta: { ...project.meta, site: "https://example.com/magpie/" }
  });

  assert.ok(md.includes("**[在线浏览](https://example.com/magpie/)**"));
});

test("intro 渲染在描述之后、工具之前", () => {
  const withIntro = {
    ...project,
    sections: new Map([["tools", { ...section, intro: "补充说明。" }]])
  };

  const md = renderReadme(withIntro);
  assert.ok(md.indexOf("本节说明。") < md.indexOf("补充说明。"));
  assert.ok(md.indexOf("补充说明。") < md.indexOf("- [A"));
});

test("目录里带方括号的标题按字面转义", () => {
  const md = renderReadme({
    ...project,
    sections: new Map([["tools", { ...section, title: "工具 [beta]" }]])
  });

  assert.ok(md.includes("- [工具 \\[beta\\]](#工具-beta)"));
});

test("名称含反引号/括号时列表项不破版", () => {
  const md = renderReadme({
    ...project,
    sections: new Map([
      [
        "tools",
        {
          ...section,
          items: [{ name: "A `x` 工具", url: "https://example.com/a(b)", description: "说明。" }]
        }
      ]
    ])
  });

  /* 名称与描述里的反引号都被转义，链接 URL 括号仍按 escapeUrl 处理 */
  assert.ok(md.includes("- [A \\`x\\` 工具](https://example.com/a%28b%29) — 说明。"));
});

test("非字符串 intro 直接忽略，不写进正文", () => {
  const md = renderReadme({
    ...project,
    sections: new Map([["tools", { ...section, intro: 42 as unknown as string }]])
  });

  assert.ok(!md.includes("42"));
});
