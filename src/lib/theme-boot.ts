import { STORAGE_KEY, THEMES } from "./theme.ts";

/**
 * 生成首帧前执行的主题引导脚本。
 *
 * 为什么是字符串拼接而不是序列化函数：两次构建必须得到逐字节相同的结果，
 * 否则 CSP 的 sha256 哈希会随构建漂移。这里把注册表以 JSON 字面量嵌入，
 * 新增主题时脚本内容自动跟随。逐字节一致已由 scripts/__tests__/theme.test.ts 锁定，
 * 此处不再重复造测试。
 */
export function themeBootScript(): string {
  const ids = THEMES.map((theme) => theme.id);
  const colors = Object.fromEntries(THEMES.map((theme) => [theme.id, theme.metaColor]));

  return (
    "try{var s=localStorage.getItem(" +
    JSON.stringify(STORAGE_KEY) +
    ");if(" +
    JSON.stringify(ids) +
    ".indexOf(s)>-1){document.documentElement.dataset.theme=s}}catch(e){}" +
    /* 双 theme-color meta（浅色默认 + media 深色变体）：两条都要同步，
       否则「强制浅色 + 系统深色」时首帧浏览器 UI 会取到深色标签的颜色。
       与 client/theme.ts 的全量同步逻辑保持一致。 */
    "var c=" +
    JSON.stringify(colors) +
    ',ms=document.querySelectorAll(\'meta[name="theme-color"]\'),t=document.documentElement.dataset.theme||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");' +
    "for(var i=0;i<ms.length;i++)ms[i].content=c[t]||c.light;" +
    'document.documentElement.classList.add("js");'
  );
}
