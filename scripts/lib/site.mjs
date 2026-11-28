import { orderedSections } from "./order.mjs";

/**
 * HTML 转义：文本节点与属性值共用。
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * 站点地址：优先 meta.site，否则按 GitHub Pages 项目站点推导。
 * @param {{ site?: string, repo: string }} meta
 * @returns {string}
 */
export function siteUrl(meta) {
  if (typeof meta.site === "string" && meta.site.trim() !== "") return meta.site;
  const [owner, name] = String(meta.repo).split("/");
  return `https://${owner}.github.io/${name}/`;
}

/**
 * 取链接的主机名，去掉 www 前缀。
 * @param {string} url
 * @returns {string}
 */
export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** 两级公共后缀：这些域名要保留三段。 */
const MULTI_SUFFIX = new Set([
  "co.uk",
  "org.uk",
  "ac.uk",
  "com.cn",
  "net.cn",
  "org.cn",
  "com.br",
  "co.jp",
  "co.kr",
  "com.au"
]);

/**
 * 可注册域名（去掉子域），用于列表里的站点列。
 * @param {string} url
 * @returns {string}
 */
export function siteOf(url) {
  const host = hostOf(url);
  if (!host || !host.includes(".")) return host;
  const parts = host.split(".");
  if (MULTI_SUFFIX.has(parts.slice(-2).join("."))) return parts.slice(-3).join(".");
  return parts.slice(-2).join(".");
}

/**
 * 稳定的 32 位字符串哈希（FNV-1a），用于确定性地派生颜色。
 * @param {string} value
 * @returns {number}
 */
function hashOf(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * 单字块按名称取色：同名同色、不同条目之间保持一点节奏。
 * 色相数量与 theme.css 里的 mg-h* 工具类一一对应。
 */
const HUE_STEPS = 8;

/**
 * 名称到色相档位（0..7）的确定性映射。
 * 用工具类而不是内联样式，是为了在 style-src 'self' 的 CSP 下仍然生效。
 * @param {string} name
 * @returns {number}
 */
export function hueOf(name) {
  return hashOf(name) % HUE_STEPS;
}

/**
 * 单字块的首字：优先拉丁字母，纯中文名才退回首个汉字。
 * @param {string} name
 * @returns {string}
 */
export function initialOf(name) {
  const latin = String(name).match(/[A-Za-z]/);
  if (latin) return latin[0].toUpperCase();
  return [...String(name).trim()][0] ?? "·";
}

/** @param {number} value */
const pad2 = (value) => String(value).padStart(2, "0");

/* ------------------------------------------------------------------ 工具类常量 */
/* 类字符串按行拆开纯粹是为了可读；join(" ") 保证逐字节确定的输出。 */

const NAV_LINK = [
  "grid grid-cols-[22px_1fr_auto] items-center gap-2 rounded-[7px]",
  "px-2.5 py-1.5 leading-5 no-underline text-ink-2 transition-colors duration-150",
  "hover:bg-hover hover:text-ink",
  "data-[active=true]:text-ink data-[active=true]:font-semibold data-[active=true]:bg-accent/9",
  "data-[active=true]:[&_.n]:text-accent data-[active=true]:[&_.c]:text-accent",
  "data-[empty=true]:hidden",
  "focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2",
  "max-[1180px]:grid-cols-[auto_1fr] max-[1180px]:border max-[1180px]:border-line",
  "max-[1180px]:bg-surface max-[1180px]:px-3 max-[1180px]:py-[11px] max-[1180px]:whitespace-nowrap",
  "max-[1180px]:snap-start max-[1180px]:data-[active=true]:border-accent",
  "max-[1180px]:[&_.c]:hidden max-[1180px]:focus-visible:-outline-offset-2"
].join(" ");

const NAV_N = "n font-mono text-meta text-ink-3 [font-variant-numeric:tabular-nums]";
const NAV_C = "c font-mono text-meta text-ink-3 [font-variant-numeric:tabular-nums]";

const LI = "border-t border-line first:border-t-0 data-[first=true]:border-t-0";

const ROW = [
  "row grid grid-cols-(--row-cols) items-center gap-4 min-h-14 px-5 py-3",
  "no-underline transition-colors duration-150",
  "hover:bg-hover active:bg-accent/8 active:duration-[60ms]",
  "hoverless:hover:bg-transparent",
  "hover:[&_.ra]:text-accent hover:[&_.ra]:opacity-100 hover:[&_.ra]:transform-none",
  "hoverless:hover:[&_.ra]:text-field-line hoverless:hover:[&_.ra]:transform-none",
  "no-tap-highlight [scroll-margin-top:4px]",
  "focus-visible:-outline-offset-3 focus-visible:rounded-md focus-visible:outline-2",
  "focus-visible:outline-accent forced:border-[ButtonBorder]",
  "max-[860px]:grid-cols-[26px_minmax(0,1fr)_16px]",
  "max-[860px]:[grid-template-areas:'mg_name_arrow'_'mg_url_arrow'_'mg_desc_arrow']",
  "max-[860px]:items-start max-[860px]:gap-x-3 max-[860px]:gap-y-0.5 max-[860px]:py-3",
  "print:px-0"
].join(" ");

const MG = [
  "grid size-[26px] place-items-center rounded-md border font-sans text-meta",
  "font-medium leading-none select-none",
  "[color:hsl(var(--h)_var(--mg-fs)_var(--mg-fl))]",
  "[background:hsl(var(--h)_var(--mg-bs)_var(--mg-bl))]",
  "[border-color:hsl(var(--h)_22%_var(--mg-dl))]",
  "max-[860px]:[grid-area:mg]"
].join(" ");

const RN = [
  "rn block truncate font-sans text-row font-medium [font-synthesis-weight:none]",
  "tracking-[-0.008em] max-[1000px]:whitespace-normal",
  "max-[860px]:[grid-area:name] max-[860px]:overflow-visible"
].join(" ");

const RD =
  "rd text-sm leading-5 text-ink-2 line-clamp-2 [text-wrap:pretty] max-[860px]:[grid-area:desc]";

const RU = [
  "ru truncate text-right font-mono text-meta text-ink-3 [font-variant-numeric:tabular-nums]",
  "max-[860px]:[grid-area:url] max-[860px]:text-left"
].join(" ");

const ARROW = `<svg class="ra size-[13px] text-field-line opacity-90 -translate-x-[3px] translate-y-[3px] transition-[opacity,transform,color] duration-150 print:hidden max-[860px]:[grid-area:arrow] max-[860px]:self-start max-[860px]:mt-[5px] max-[860px]:opacity-45 max-[860px]:transform-none" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4.5 11.5 11.5 4.5M6.2 4.5h5.3v5.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const SEC = [
  "sec overflow-hidden rounded-card border border-line bg-surface [box-shadow:var(--shadow-card)]",
  "target:border-accent/45 motion-safe:target:animate-pulse-ring",
  "[&:not(:first-of-type)]:mt-8 print:border-0 print:break-inside-auto"
].join(" ");

const SEC_H = [
  "flex items-baseline gap-x-4 border-b border-line bg-head px-5 pt-[15px] pb-3.5",
  "max-[860px]:flex-wrap max-[860px]:gap-y-1.5",
  "max-[640px]:px-4 max-[640px]:pt-3.5 max-[640px]:pb-[13px]"
].join(" ");

const SEC_TOP = "flex flex-none items-baseline gap-2";
const SEC_N = "font-mono text-meta text-ink-3 [font-variant-numeric:tabular-nums]";
const SEC_C =
  "font-mono text-meta text-ink-3 [font-variant-numeric:tabular-nums] [&_b]:font-normal";

const SEC_D = [
  "ml-auto min-w-0 basis-auto text-right text-sm leading-[1.6] text-ink-2",
  "[text-wrap:pretty] [text-spacing-trim:space-first]",
  "max-[860px]:basis-full max-[860px]:ml-0 max-[860px]:text-left max-[640px]:text-[12.5px]"
].join(" ");

const SEC_INTRO =
  "m-0 border-b border-line px-5 py-2.5 text-sm leading-[1.6] text-ink-2 [text-wrap:pretty] max-[640px]:px-4";

const SEC_EMPTY = "m-0 px-5 pt-7 pb-[30px] text-sm text-ink-3 max-[640px]:px-4";

const ROWS_UL = "m-0 list-none p-0 print:[&>li]:break-inside-avoid";

/**
 * 左侧章节导航的一项。
 * @param {{ anchor: string, title: string, items: unknown[] }} section
 * @param {number} index
 * @returns {string}
 */
function renderNavItem(section, index) {
  const order = index + 1;
  const count = Array.isArray(section.items) ? section.items.length : 0;
  return [
    `<a class="${NAV_LINK}" href="#${escapeHtml(section.anchor)}" data-sec="${escapeHtml(section.anchor)}" data-total="${count}"`,
    ` aria-label="${escapeHtml(section.title)}，${count} 个条目">`,
    `<span class="${NAV_N}" aria-hidden="true">${pad2(order)}</span>`,
    `<span class="t">${escapeHtml(section.title)}</span>`,
    `<span class="${NAV_C}" aria-hidden="true" data-count>${count}</span>`,
    "</a>"
  ].join("");
}

/**
 * 列表里的一行。
 * @param {{ name: string, url: string, description: string }} item
 * @param {string} sectionTitle
 * @returns {string}
 */
function renderRow(item, sectionTitle) {
  const host = hostOf(item.url);
  const site = siteOf(item.url);
  const search = `${item.name} ${item.description} ${host} ${sectionTitle}`.toLowerCase();
  const hint = host && host !== site ? `，${escapeHtml(host)}` : "";

  return [
    `<li class="${LI}">`,
    `<a class="${ROW}" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer"`,
    ` data-search="${escapeHtml(search)}">`,
    `<span class="mg mg-h${hueOf(item.name)} ${MG}" aria-hidden="true">${escapeHtml(initialOf(item.name))}</span>`,
    `<span class="${RN}">${escapeHtml(item.name)}</span>`,
    `<span class="${RD}">${escapeHtml(item.description)}</span>`,
    `<span class="${RU}">${escapeHtml(site)}</span>`,
    ARROW,
    `<span class="sr-only">（在新标签页打开${hint}）</span>`,
    "</a>",
    "</li>"
  ].join("");
}

/**
 * 一个章节卡片。
 * @param {{ anchor: string, title: string, description: string, intro?: string, items: Array<{ name: string, url: string, description: string }> }} section
 * @param {number} index
 * @returns {string}
 */
function renderSection(section, index) {
  const order = index + 1;
  const items = Array.isArray(section.items) ? section.items : [];
  const lines = [
    `  <section class="${SEC}" id="${escapeHtml(section.anchor)}" data-sec="${escapeHtml(section.anchor)}">`,
    `    <header class="${SEC_H}">`,
    `      <div class="${SEC_TOP}">`,
    `        <span class="${SEC_N}" aria-hidden="true">${pad2(order)}</span>`,
    `        <h2 class="m-0 font-semibold text-lg tracking-[-0.014em]">${escapeHtml(section.title)}</h2>`,
    `        <span class="${SEC_C}" aria-label="${items.length} 个条目"><b data-total="${items.length}">${items.length}</b></span>`,
    "      </div>",
    `      <p class="${SEC_D}">${escapeHtml(section.description)}</p>`,
    "    </header>"
  ];

  if (section.intro) {
    lines.push(`    <p class="${SEC_INTRO}">${escapeHtml(section.intro)}</p>`);
  }

  if (items.length === 0) {
    lines.push(`    <p class="${SEC_EMPTY}">暂无收录，欢迎提交 PR。</p>`);
  } else {
    lines.push(`    <ul class="${ROWS_UL}">`);
    for (const item of items) lines.push(`      ${renderRow(item, section.title)}`);
    lines.push("    </ul>");
  }

  lines.push("  </section>");
  return lines.join("\n");
}

/**
 * 渲染整页 HTML。纯函数：同样的输入与模板得到逐字节相同的输出。
 * @param {{ meta: any, index: { sections: string[] }, sections: Map<string, any> }} project
 * @param {string} template 含 {{PLACEHOLDER}} 的页面骨架
 * @returns {string}
 */
export function renderSite({ meta, index, sections }, template) {
  const entries = orderedSections({ index, sections });

  const total = entries.reduce(
    (sum, section) => sum + (Array.isArray(section.items) ? section.items.length : 0),
    0
  );

  const values = {
    TITLE: escapeHtml(meta.title),
    TAGLINE: escapeHtml(meta.tagline),
    PAGE_TITLE: escapeHtml(`${meta.title} · AI 工具与资源清单`),
    DESCRIPTION: escapeHtml(meta.description),
    CONTRIBUTING: escapeHtml(meta.contributing ?? ""),
    CANONICAL: escapeHtml(siteUrl(meta)),
    REPO_URL: escapeHtml(`https://github.com/${meta.repo}`),
    REPO: escapeHtml(meta.repo),
    LICENSE: escapeHtml(meta.license),
    COUNT: String(total),
    SECTION_COUNT: String(entries.length),
    NAV: entries.map(renderNavItem).join("\n"),
    BODY: entries.map(renderSection).join("\n")
  };

  return template.replace(/\{\{([A-Z_]+)\}\}/g, (placeholder, key) =>
    Object.hasOwn(values, key) ? values[key] : placeholder
  );
}
