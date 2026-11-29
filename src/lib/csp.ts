/**
 * 生产环境 CSP：静态站可用的最严格组合。
 * 元标签形式的 CSP 不支持 frame-ancestors / report-uri，GH Pages 也无法设响应头，
 * 因此点击劫持防护在本部署形态下无解——这一点写在这里，避免以后加一条无效指令。
 * 内联脚本/样式的 sha256 由 site-postprocess 在构建后注入。
 */
export const PRODUCTION_CSP =
  "default-src 'none'; base-uri 'none'; form-action 'none'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'none'";
