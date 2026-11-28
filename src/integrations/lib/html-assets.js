/**
 * 产物 HTML 的纯字符串手术：可被单测直接调用，不碰文件系统。
 * @module
 */

import { createHash } from "node:crypto";

const STYLESHEET_LINK = /<link\b[^>]*>/gi;
const ROOT_RELATIVE_ASSET = /(?:href|src)="(\/\.\/[^"]*|\/_astro\/[^"]*)"/g;

/**
 * base: "./" 会让 Astro 注入 `="/./_astro/…"`，前导斜杠使它退化为根相对，
 * 子路径部署会 404。这里统一改写成 `="./_astro/…"`。
 * @param {string} html
 * @returns {{ html: string, count: number }}
 */
export function relativizeAssets(html) {
  let count = 0;
  const next = html.replaceAll('="/./', () => {
    count += 1;
    return '="./';
  });
  return { html: next, count };
}

/**
 * 相对化之后仍残留的根相对资源（任何一条都意味着构建产物不可用）。
 * @param {string} html
 * @returns {string[]}
 */
export function findRootRelativeAssets(html) {
  return [...html.matchAll(ROOT_RELATIVE_ASSET)].map((match) => match[1]);
}

/**
 * 找出所有 rel=stylesheet 的 link 标签。只认双引号属性——Astro 的产物格式固定，
 * 若将来格式变化，这里会返回空数组而不是静默改错。
 * @param {string} html
 * @returns {Array<{ tag: string, href: string }>}
 */
export function findStylesheetLinks(html) {
  const links = [];
  for (const match of html.matchAll(STYLESHEET_LINK)) {
    const tag = match[0];
    if (!/\brel="stylesheet"/i.test(tag)) continue;
    const href = tag.match(/\bhref="([^"]*)"/i);
    if (href) links.push({ tag, href: href[1] });
  }
  return links;
}

/**
 * 把某个 link 标签替换成内联 style。CSS 里出现 `</style>` 会提前闭合标签，
 * 这种输入必须直接失败而不是悄悄产出坏 HTML。
 * @param {string} html
 * @param {string} tag 完整的 link 标签
 * @param {string} css
 * @returns {string}
 */
export function inlineStylesheet(html, tag, css) {
  if (css.includes("</style")) {
    throw new Error("CSS 含 </style，无法安全内联");
  }
  return html.replace(tag, () => `<style>\n${css}</style>`);
}

/** 内联脚本 / 样式的 CSP 哈希。元标签 CSP 不支持 nonce 的可靠分发，哈希是静态站的正解。 */
const CSP_TAG = /<meta[^>]*http-equiv="Content-Security-Policy"[^>]*>/;

/**
 * 把页面里的内联 <script> / <style> 的 sha256 注入 CSP。
 * 必须在所有内联改写（例如 404 样式内联）完成之后调用。
 * @param {string} html
 * @returns {{ html: string, injected: number }}
 */
export function injectCspHashes(html) {
  const tag = html.match(CSP_TAG)?.[0];
  if (!tag) return { html, injected: 0 };
  const content = tag.match(/content="([^"]*)"/);
  if (!content) return { html, injected: 0 };

  const inlineScripts = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)]
    .map((match) => match[1])
    .filter((text) => text.trim() !== "");
  const inlineStyles = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(
    (match) => match[1]
  );

  /** @param {string[]} texts */
  const hashesOf = (texts) => [
    ...new Set(
      texts.map((text) => `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`)
    )
  ];

  const scriptHashes = hashesOf(inlineScripts);
  const styleHashes = hashesOf(inlineStyles);
  let csp = content[1];
  if (scriptHashes.length > 0) {
    csp = csp.replace("script-src 'self'", `script-src 'self' ${scriptHashes.join(" ")}`);
  }
  if (styleHashes.length > 0) {
    csp = csp.replace("style-src 'self'", `style-src 'self' ${styleHashes.join(" ")}`);
  }

  const nextTag = tag.replace(content[0], `content="${csp}"`);
  return {
    html: html.replace(tag, () => nextTag),
    injected: scriptHashes.length + styleHashes.length
  };
}
