import type { APIRoute } from "astro";
import meta from "../../data/meta.json";
import { siteUrl } from "../../scripts/lib/site.ts";

/** 最小 XML 转义：base/lastmod 来自数据，拼进 XML 前必须处理这五个字符。 */
function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/** 单页站点：一条 <url> 足够；lastmod 用数据里的更新日期，避免每次构建都“有新内容”。 */
export const GET: APIRoute = () => {
  const base = siteUrl(meta);
  const lastmod = meta.updated ?? "";
  /* 校验脚本保证 updated 合法，这里仍兜底：格式不是 YYYY-MM-DD 时省略节点而非原样输出，
     搜索引擎对非法 lastmod 的处理不如缺省安全。 */
  const lastmodNode = /^\d{4}-\d{2}-\d{2}$/.test(lastmod)
    ? `<lastmod>${escapeXml(lastmod)}</lastmod>`
    : "";
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${escapeXml(base)}</loc>${lastmodNode}</url>
</urlset>
`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
