import { STORAGE_KEY, themeById, toggleTarget } from "../lib/theme.js";

/** @returns {string | null} */
function readStored() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** @param {string | null} value */
function writeStored(value) {
  try {
    if (value) localStorage.setItem(STORAGE_KEY, value);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* 隐私模式：只在本次会话生效 */
  }
}

/**
 * 主题交互：主按钮二态切换，弹出面板选四套主题或跟随系统。
 * 面板的开合交给原生 popover（popovertarget），这里只负责选值与状态同步。
 */
export function initTheme() {
  const root = document.documentElement;
  const toggle = /** @type {HTMLButtonElement | null} */ (
    document.querySelector("[data-theme-toggle]")
  );
  const panel = /** @type {HTMLElement | null} */ (
    document.querySelector("[data-theme-menu-panel]")
  );
  const options = /** @type {HTMLButtonElement[]} */ ([
    ...document.querySelectorAll("[data-theme-option]")
  ]);
  const icons = /** @type {SVGElement[]} */ ([...document.querySelectorAll("[data-theme-icon]")]);
  const meta = /** @type {HTMLMetaElement | null} */ (
    document.querySelector('meta[name="theme-color"]')
  );
  const trigger = /** @type {HTMLButtonElement | null} */ (
    document.querySelector("[data-theme-menu]")
  );
  const mql = matchMedia("(prefers-color-scheme: dark)");

  const chosen = () => root.dataset.theme ?? null;
  const effective = () => chosen() ?? (mql.matches ? "dark" : "light");
  const isDark = () => Boolean(themeById(effective()).dark);

  const sync = () => {
    const theme = themeById(effective());
    if (meta && theme.metaColor) meta.content = theme.metaColor;
    if (toggle) {
      toggle.setAttribute("aria-label", `切换主题（当前：${theme.label}）`);
      toggle.setAttribute("aria-pressed", String(isDark()));
    }
    for (const icon of icons) {
      icon.classList.toggle("hidden", icon.dataset.themeIcon !== (isDark() ? "dark" : "light"));
    }
    for (const option of options) {
      const id = option.dataset.themeOption === "auto" ? null : option.dataset.themeOption;
      const active = id === chosen();
      option.dataset.active = String(active);
      option.setAttribute("aria-pressed", String(active));
    }
  };

  const apply = () => {
    /* 换肤那一帧整体禁过渡，避免任何补间闪烁（见 mechanics.css 的 theme-swap） */
    root.classList.add("theme-swap");
    sync();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => root.classList.remove("theme-swap"));
    });
  };

  /** @param {string | null} id */
  const setTheme = (id) => {
    if (id) root.dataset.theme = id;
    else delete root.dataset.theme;
    writeStored(id);
    apply();
  };

  toggle?.addEventListener("click", () => {
    setTheme(toggleTarget(effective()));
  });

  for (const option of options) {
    option.addEventListener("click", () => {
      const id = option.dataset.themeOption === "auto" ? null : option.dataset.themeOption;
      setTheme(id ?? null);
      panel?.hidePopover?.();
      toggle?.focus({ preventScroll: true });
    });
  }

  /* 面板在 top layer 里，包含块是视口——必须按触发键手动锚定。
     横向对齐触发键右缘，纵向贴住头部底边（避免盖住第二行的搜索框）。 */
  const header = /** @type {HTMLElement | null} */ (document.querySelector("[data-hdr]"));
  const positionPanel = () => {
    if (!panel || !trigger) return;
    const triggerRect = trigger.getBoundingClientRect();
    const width = panel.offsetWidth || 176;
    const left = Math.max(8, Math.min(innerWidth - width - 8, triggerRect.right - width));
    const top = (header?.getBoundingClientRect().bottom ?? 56) + 8;
    panel.style.left = `${Math.round(left)}px`;
    panel.style.top = `${Math.round(top)}px`;
    panel.style.right = "auto";
  };

  panel?.addEventListener("beforetoggle", (event) => {
    if (/** @type {ToggleEvent} */ (event).newState === "open") positionPanel();
  });

  panel?.addEventListener("toggle", (event) => {
    const open = /** @type {ToggleEvent} */ (event).newState === "open";
    trigger?.setAttribute("aria-expanded", String(open));
    if (open) positionPanel();
  });

  const repositionIfOpen = () => {
    if (panel?.matches(":popover-open")) positionPanel();
  };
  addEventListener("resize", repositionIfOpen, { passive: true });
  addEventListener("scroll", repositionIfOpen, { passive: true });

  mql.addEventListener("change", () => {
    if (!chosen()) apply();
  });

  sync();
}
