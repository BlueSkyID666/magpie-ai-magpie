import { $, $$, rafThrottle, setState } from "./dom.js";

/**
 * 滚动高亮：跟随滚动更新「当前章节」，同步 rail 的 aria-current 与粘性导航的遮罩。
 * 搜索进行中时，头部标签优先显示搜索统计（由 setInfo 注入）。
 */
export function initSpy() {
  const hdr = $("[data-hdr]");
  const live = /** @type {HTMLElement | null} */ ($("[data-live]"));
  const railNav = /** @type {HTMLElement | null} */ ($("[data-rail] nav"));
  const railLinks = /** @type {HTMLAnchorElement[]} */ ($$("[data-rail] a"));
  const sections = /** @type {HTMLElement[]} */ ($$("section[data-sec]"));
  const titles = new Map(sections.map((sec) => [sec, sec.querySelector("h2")]));
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

  let info = "";
  let line = 96;
  let current = "";
  let lastTitle = null;
  let lastOn = null;
  let railHold = 0;

  const syncRailMask = () => {
    if (!railNav) return;
    const max = railNav.scrollWidth - railNav.clientWidth;
    setState(railNav, "left", railNav.scrollLeft > 2);
    setState(railNav, "scrollable", max > 4 && railNav.scrollLeft < max - 2);
  };

  const measure = () => {
    /* 判定线与锚点补偿对齐：直接读 html 的 scroll-padding-top。
       移动端头部下方还压着一行 rail chips，锚点停在 155px 而头部只有 90px，
       用固定偏移会让「跳转后的那一节」永远不成为当前章节。 */
    const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
    line = (Number.isFinite(pad) ? pad : (hdr?.offsetHeight || 56) + 20) + 8;
    syncRailMask();
  };

  const holdRail = () => {
    railHold = performance.now() + 1200;
  };

  for (const type of ["wheel", "pointerdown", "touchstart"]) {
    railNav?.addEventListener(type, holdRail, { passive: true });
  }
  railNav?.addEventListener("scroll", syncRailMask, { passive: true });

  /** @param {boolean} force */
  const scrollActiveIntoView = (force) => {
    if (!railNav || railNav.scrollWidth <= railNav.clientWidth + 4) return;
    if (!force && performance.now() < railHold) return;
    const link = railLinks.find((item) => item.dataset.active === "true");
    if (!link) return;
    const navRect = railNav.getBoundingClientRect();
    const linkRect = link.getBoundingClientRect();
    const pad = 24;
    if (!force && linkRect.left >= navRect.left + pad && linkRect.right <= navRect.right - pad) {
      return;
    }
    const max = railNav.scrollWidth - railNav.clientWidth;
    const next = Math.min(max, Math.max(0, linkRect.left - navRect.left + railNav.scrollLeft - 40));
    if (!force && Math.abs(next - railNav.scrollLeft) <= 1) return;
    railNav.scrollTo({ left: next, behavior: reduceMotion.matches ? "instant" : "smooth" });
  };

  const spy = () => {
    let hit = null;
    let real = false;
    for (const sec of sections) {
      if (sec.hidden) continue;
      if (sec.getBoundingClientRect().top <= line) {
        hit = sec;
        real = true;
      }
    }
    if (!hit) hit = sections.find((sec) => !sec.hidden) ?? null;

    const doc = document.documentElement;
    if (
      doc.scrollHeight > innerHeight + 8 &&
      Math.ceil(innerHeight + scrollY) >= doc.scrollHeight - 2
    ) {
      const visible = sections.filter((sec) => !sec.hidden);
      if (visible.length > 0) hit = visible[visible.length - 1];
    }

    const id = hit ? (hit.dataset.sec ?? "") : "";
    if (id !== current) {
      current = id;
      for (const link of railLinks) {
        const on = link.dataset.sec === id;
        setState(link, "active", on);
        if (on) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
      scrollActiveIntoView(false);
    }

    const title = info || (real && hit ? (titles.get(hit)?.textContent ?? "") : "");
    if (title !== lastTitle) {
      if (live) live.textContent = title;
      lastTitle = title;
    }
    const on = title !== "";
    if (on !== lastOn) {
      setState(live, "on", on);
      setState(hdr, "running", on);
      lastOn = on;
    }
  };

  const frame = rafThrottle(() => {
    setState(hdr, "scrolled", scrollY > 8);
    spy();
  });

  addEventListener("scroll", frame, { passive: true });
  addEventListener("resize", () => {
    measure();
    scrollActiveIntoView(true);
    frame();
  });

  measure();
  frame();
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      measure();
      spy();
    });
  }

  return {
    /** 搜索统计变化时调用；空串表示回到“按章节显示”。 */
    setInfo(text) {
      info = text;
      frame();
    },
    /** 过滤之后重新测量并定位（章节显隐会改变文档高度）。 */
    refresh() {
      measure();
      frame();
    }
  };
}
