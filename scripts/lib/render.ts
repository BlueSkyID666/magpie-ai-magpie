import { orderedSections } from "./order.ts";
import type { Meta, Project, Section } from "./types.ts";

const GENERATED_NOTE =
  "<!-- 本文件由 scripts/build.ts 从 data/ 自动生成，请勿直接编辑；修改 data/ 后运行 `npm run build`。 -->";

const EMPTY_SECTION = "_暂无收录，欢迎提交 PR。_";

function escapeText(text: string): string {
  return text.replace(/[\\[\]`]/g, "\\$&");
}

/**
 * 块级正文（description/intro/contributing/tagline）的行内转义：
 * 中和 `[`/`]` 防伪链接，但保留反引号——这些是可信文案，`npm run build`
 * 这类代码段应保持样式；列表项里才需要连反引号一起转义（见 escapeText）。
 */
function escapeProse(text: string): string {
  return text.replace(/[\\[\]]/g, "\\$&");
}

/**
 * 独立段落的转义：在 escapeProse 之上，额外中和段首的块级结构标记
 * （标题 `#`、引用 `>`、列表 `-`/`+`/`*`/`1.`，含带少量前导空格的形态——
 * CommonMark 允许标记前有 1-3 个空格），防止描述被解析成标题或列表项。
 * 转义后的字符在 Markdown 里仍按原字面渲染，不影响正常文案。
 */
function escapeParagraph(text: string): string {
  const escaped = escapeProse(text);
  const start = escaped.length - escaped.trimStart().length;
  const body = escaped.slice(start);
  if (/^[>*#+-]/.test(body)) return `${escaped.slice(0, start)}\\${body}`;
  if (/^\d+\./.test(body)) return `${escaped.slice(0, start)}${body.replace(".", "\\.")}`;
  return escaped;
}

function escapeUrl(url: string): string {
  return url.replace(/\(/g, "%28").replace(/\)/g, "%29");
}

function renderSection(section: Section): string {
  const lines = [`## ${section.title}`, "", escapeParagraph(section.description)];
  /* intro 可能来自脏数据：校验只警告不中止，这里同步忽略，避免把非字符串渲染进正文。 */
  if (typeof section.intro === "string" && section.intro.trim() !== "") {
    lines.push("", escapeParagraph(section.intro));
  }
  lines.push("");

  if (!Array.isArray(section.items) || section.items.length === 0) {
    lines.push(EMPTY_SECTION);
  } else {
    for (const item of section.items) {
      /* description 同样可能含 `[`、反引号甚至换行：转义行内标记，新行折叠为空格防止列表项断裂。 */
      const description = escapeText(item.description).replace(/\r?\n/g, " ");
      lines.push(`- [${escapeText(item.name)}](${escapeUrl(item.url)}) — ${description}`);
    }
  }
  return lines.join("\n");
}

/** 渲染所需的最小输入：只读 meta / index / sections，不关心 files。 */
export interface RenderInput {
  meta: Meta;
  index: Project["index"];
  sections: Map<string, Section>;
}

/** 渲染完整 README。纯函数，同样输入必得逐字节相同输出。 */
export function renderReadme({ meta, index, sections }: RenderInput): string {
  const entries = orderedSections({ index, sections });

  const blocks = [GENERATED_NOTE, `# ${meta.title}`, `> ${escapeProse(meta.tagline)}`];
  if (meta.site) blocks.push(`**[在线浏览](${escapeUrl(meta.site)})**`);
  if (meta.description) blocks.push(escapeParagraph(meta.description));

  /* 维护信号：总数与数据更新日期都来自 data/（确定性），刻意不写构建时间戳。 */
  const total = [...sections.values()].reduce(
    (count, section) => count + (Array.isArray(section.items) ? section.items.length : 0),
    0
  );
  const stats = [`收录 ${total} 个工具`];
  if (meta.updated) stats.push(`数据更新 ${meta.updated}`);
  blocks.push(stats.join(" · "));

  const toc = ["## 目录", ""];
  if (entries.length === 0) {
    toc.push("_暂无分类。_");
  } else {
    for (const entry of entries) toc.push(`- [${escapeText(entry.title)}](#${entry.anchor})`);
  }
  blocks.push(toc.join("\n"));

  for (const entry of entries) blocks.push(renderSection(entry));

  blocks.push(
    [
      "## 贡献",
      "",
      escapeParagraph(meta.contributing),
      "",
      "编辑 `data/sections/` 下的 JSON 文件后运行 `npm run build` 重新生成 README，不要直接修改本文件。",
      "",
      "提交前可运行 `npm run check:links` 抽查外链，失效链接请替换或移除。"
    ].join("\n")
  );
  blocks.push(
    ["## 许可", "", `[${meta.license}](LICENSE) © ${String(meta.repo).split("/")[0]}`].join("\n")
  );

  return `${blocks.join("\n\n")}\n`;
}
