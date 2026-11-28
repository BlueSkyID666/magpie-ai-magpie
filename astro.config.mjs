// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import meta from "./data/meta.json";
import { siteUrl } from "./scripts/lib/site.mjs";
import sitePostprocess from "./src/integrations/site-postprocess.mjs";

export default defineConfig({
  /* canonical 与 og 用 data/meta.json 推导（siteUrl 优先 meta.site）；页面内资源走相对路径 */
  site: siteUrl(meta),
  /* base './'：一次构建同时兼容 github.io/magpie/ 子路径与自定义域名根路径 */
  base: "./",
  outDir: "dist",
  integrations: [sitePostprocess()],
  vite: {
    plugins: [tailwindcss()]
  }
});
