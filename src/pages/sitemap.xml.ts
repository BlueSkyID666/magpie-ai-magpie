import type { APIRoute } from "astro";
import meta from "../../data/meta.json";
import { siteUrl } from "../../scripts/lib/site.ts";

/** 单页站点：一条 <url> 足够；lastmod 用数据里的更新日期，避免每次构建都“有新内容”。 */
export const GET: APIRoute = () => {
  const base = siteUrl(meta);
  const lastmod = meta.updated ?? "";
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${base}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>
</urlset>
`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
