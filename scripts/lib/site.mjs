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
 * 色相数量与 mechanics.css 里的 .mg-h* 工具类一一对应。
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

/** 多租户域名：站点列显示 owner/repo 比重复的域名更有信息量。 */
const MULTI_TENANT = new Set(["github.com", "gitee.com", "gitlab.com", "huggingface.co", "hf.co"]);
const TENANT_PREFIX = new Set(["spaces", "datasets", "models", "collections"]);

/**
 * 列表「站点」列：多租户域名取路径前两段（去掉 spaces/datasets 这类前缀），
 * 其余仍显示可注册域名。
 * @param {string} url
 * @returns {string}
 */
export function labelOf(url) {
  const host = hostOf(url);
  const site = siteOf(url);
  if (!MULTI_TENANT.has(host)) return site;
  try {
    const parts = new URL(url).pathname
      .split("/")
      .filter(Boolean)
      .filter((part) => !TENANT_PREFIX.has(part));
    if (parts.length >= 2)
      return `${parts[0]}/${parts
        .slice(1)
        .join("/")
        .replace(/\.git$/, "")}`;
    return parts[0] ?? site;
  } catch {
    return site;
  }
}

/** @param {number} value */
const pad2 = (value) => String(value).padStart(2, "0");
