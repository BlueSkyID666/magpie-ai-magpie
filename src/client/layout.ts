import { $ } from "./dom.ts";

/**
 * 头部高度是全局布局常量：scroll-padding、rail 粘性位置、主题面板定位都依赖它。
 * 不写死像素，实测后写回 --spacing-hdr；改字体、改站名、换语言都不会错位。
 * （CSSOM 赋值不受 style-src 内联样式限制。）
 */
export function initLayout(): void {
  const hdr = $<HTMLElement>("[data-hdr]");
  if (!hdr) {
    console.warn("[magpie] 缺少 [data-hdr]，头部高度将使用 CSS 默认值");
    return;
  }

  const sync = (): void => {
    const height = Math.round(hdr.getBoundingClientRect().height);
    if (height > 0) document.documentElement.style.setProperty("--spacing-hdr", `${height}px`);
  };

  new ResizeObserver(sync).observe(hdr);
  addEventListener("resize", sync, { passive: true });
  document.fonts?.ready.then(sync);
  sync();
}
