import { STORAGE_KEY, nextMode, themeById } from "../lib/theme.js";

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
 * 主题：一个按钮循环三档（跟随系统 → 浅色 → 深色）。
 * 图标即当前档位，点击直接进下一档；选择只存 light / dark，回到跟随系统就清存储。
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
  const mode = () => chosen() ?? "system";
  const effective = () => chosen() ?? (mql.matches ? "dark" : "light");

  const sync = () => {
    const theme = themeById(effective());
    if (meta && theme.metaColor) meta.content = theme.metaColor;
    const current = mode();
    if (toggle) toggle.setAttribute("aria-label", `切换主题（当前：${labelOf(current)}）`);
    for (const icon of icons) {
      icon.classList.toggle("hidden", icon.dataset.themeIcon !== current);
    }
  };

  /** @param {string} id */
  const labelOf = (id) => (id === "system" ? "跟随系统" : id === "dark" ? "深色" : "浅色");

  const apply = () => {
    /* 换肤那一帧整体禁过渡，避免任何补间闪烁（见 mechanics.css 的 theme-swap） */
    root.classList.add("theme-swap");
    sync();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => root.classList.remove("theme-swap"));
    });
  };

  /** @param {string} value system | light | dark */
  const setMode = (value) => {
    if (value === "system") delete root.dataset.theme;
    else root.dataset.theme = value;
    writeStored(value === "system" ? null : value);
    apply();
  };

  toggle?.addEventListener("click", () => {
    setMode(nextMode(mode()));
  });

  mql.addEventListener("change", () => {
    if (!chosen()) apply();
  });

  sync();
}
