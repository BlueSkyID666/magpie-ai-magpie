import { $, rafThrottle, setState } from "./dom.ts";

/** 回到顶部：滚过一屏后出现，点击平滑回顶（reduced-motion 时瞬移）。 */
export function initBackTop(): void {
  const button = $<HTMLButtonElement>("[data-backtop]");
  if (!button) return;

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

  const update = rafThrottle(() => {
    const shown = button.dataset.show === "true";
    const show = scrollY > innerHeight * (shown ? 0.95 : 1.05);
    if (shown !== show) setState(button, "show", show);
  });

  button.addEventListener("click", () => {
    scrollTo({ top: 0, behavior: reduceMotion.matches ? "instant" : "smooth" });
  });

  addEventListener("scroll", update, { passive: true });
  update();
}
