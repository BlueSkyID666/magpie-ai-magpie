import { STORAGE_KEY, THEMES } from "./theme.js";

/**
 * 生成首帧前执行的主题引导脚本。
 *
 * 为什么是字符串拼接而不是序列化函数：两次构建必须得到逐字节相同的结果，
 * 否则 CSP 的 sha256 哈希会随构建漂移。这里把注册表以 JSON 字面量嵌入，
 * 新增主题时脚本内容自动跟随。
 *
 * @returns {string}
 */
export function themeBootScript() {
  const ids = THEMES.filter((theme) => theme.id !== null).map((theme) => theme.id);
  const colors = Object.fromEntries(
    THEMES.filter((theme) => theme.id !== null).map((theme) => [theme.id, theme.metaColor])
  );

  return (
    "try{var s=localStorage.getItem(" +
    JSON.stringify(STORAGE_KEY) +
    ");if(" +
    JSON.stringify(ids) +
    ".indexOf(s)>-1){document.documentElement.dataset.theme=s}}catch(e){}" +
    "var m=document.querySelector('meta[name=\"theme-color\"]'),c=" +
    JSON.stringify(colors) +
    ';if(m){var t=document.documentElement.dataset.theme||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");m.content=c[t]||c.light}' +
    'document.documentElement.classList.add("js");'
  );
}
