import { STORAGE_KEY, themeById, toggleTarget } from "../lib/theme.js";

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
 * 主题交互：一个按钮在浅色 / 深色之间切换。
 * 没有手动选择时跟随系统（CSS 的 prefers-color-scheme 负责配色，这里只同步
 * 浏览器 UI 颜色与按钮状态）。
 */
export function initTheme() {
  const root = document.documentElement;
  const toggle = /** @type {HTMLButtonElement | null} */ (
    document.querySelector("[data-theme-toggle]")
  );
  const icons = /** @type {SVGElement[]} */ ([...document.querySelectorAll("[data-theme-icon]")]);
  const meta = /** @type {HTMLMetaElement | null} */ (
    document.querySelector('meta[name="theme-color"]')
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

  /* 系统偏好变化：只影响“还没手动选过”的用户 */
  mql.addEventListener("change", () => {
    if (!chosen()) apply();
  });

  sync();
}
