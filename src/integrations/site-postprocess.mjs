import { readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

/**
 * 构建后处理（产物级不变量都在这里守护）：
 * 1. 资源 URL 相对化——base './' 下 Astro 注入的链接会渲染成 '/./_astro/…'，
 *    前导斜杠使它退化为根相对，github.io 子路径部署会 404，统一改写成 './_astro/…'。
 * 2. 404 样式内联——GitHub Pages 会把 404 停在任意丢失路径上，相对资源跟着失效，
 *    保持零请求单文件。
 */
export default function sitePostprocess() {
  const name = "site-postprocess";
  return {
    name,
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const outDir = resolve(dir.pathname);

        /* 1) 相对化根相对的资源引用 */
        const pages = (await readdir(outDir)).filter((file) => file.endsWith(".html"));
        for (const page of pages) {
          const file = join(outDir, page);
          let html = await readFile(file, "utf8");
          const before = html;
          html = html.replaceAll('="/./', '="./');
          if (html !== before) {
            await writeFile(file, html);
            logger.info(`${name}: ${page} 资源 URL 已相对化`);
          }
        }

        /* 2) 404 样式内联 */
        const file404 = join(outDir, "404.html");
        let html404;
        try {
          html404 = await readFile(file404, "utf8");
        } catch {
          logger.warn(`${name}: 找不到 dist/404.html，跳过内联`);
          return;
        }
        const links = [...html404.matchAll(/<link[^>]*rel="stylesheet"[^>]*>/g)];
        if (links.length === 0) return;
        /* 若某样式 chunk 同时被其它页面引用，内联后绝不能删源文件 */
        const indexHtml = await readFile(join(outDir, "index.html"), "utf8").catch(() => "");
        for (const link of links) {
          const href = link[0].match(/href="([^"]+)"/);
          if (!href) continue;
          const cssFile = join(outDir, href[1]);
          try {
            const css = await readFile(cssFile, "utf8");
            html404 = html404.replace(link[0], `<style>\n${css}</style>`);
            if (!indexHtml.includes(href[1])) {
              await rm(cssFile, { force: true });
            }
          } catch {
            logger.warn(`${name}: 读取 ${href[1]} 失败，保留外链`);
          }
        }
        await writeFile(file404, html404);
        logger.info(`${name}: 404 样式已内联（${links.length} 处）`);
      }
    }
  };
}
