import { orderedSections } from "./order.ts";
import type { Meta, Project, Section } from "./types.ts";

const GENERATED_NOTE =
  "<!-- 本文件由 scripts/build.ts 从 data/ 自动生成，请勿直接编辑；修改 data/ 后运行 `npm run build`。 -->";

const EMPTY_SECTION = "_暂无收录，欢迎提交 PR。_";

function escapeText(text: string): string {
  return text.replace(/[\\[\]]/g, "\\$&");
}

function escapeUrl(url: string): string {
  return url.replace(/\(/g, "%28").replace(/\)/g, "%29");
}

function renderSection(section: Section): string {
  const lines = [`## ${section.title}`, "", section.description];
  /* intro 可能来自脏数据：校验只警告不中止，这里同步忽略，避免把非字符串渲染进正文。 */
  if (typeof section.intro === "string" && section.intro.trim() !== "") {
    lines.push("", section.intro);
  }
  lines.push("");

  if (!Array.isArray(section.items) || section.items.length === 0) {
    lines.push(EMPTY_SECTION);
  } else {
    for (const item of section.items) {
      lines.push(`- [${escapeText(item.name)}](${escapeUrl(item.url)}) — ${item.description}`);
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

  const blocks = [GENERATED_NOTE, `# ${meta.title}`, `> ${meta.tagline}`];
  if (meta.site) blocks.push(`**[在线浏览](${escapeUrl(meta.site)})**`);
  if (meta.description) blocks.push(meta.description);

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
      meta.contributing,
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
