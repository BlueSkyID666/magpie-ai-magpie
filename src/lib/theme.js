/**
 * 主题注册表：两套调色板 + 三种模式（跟随系统 / 浅色 / 深色）。
 * 组件、引导脚本、meta 颜色都从这里派生。
 * @module
 */

/**
 * @typedef {object} Theme
 * @property {"light" | "dark"} id
 * @property {string} label
 * @property {string} metaColor 浏览器 UI 颜色
 * @property {boolean} dark
 */

/** @type {Theme[]} */
export const THEMES = [
  { id: "light", label: "浅色", metaColor: "#fbfbfc", dark: false },
  { id: "dark", label: "深色", metaColor: "#0a0a0c", dark: true }
];

/** 循环顺序：跟随系统 → 浅色 → 深色 → 跟随系统。 */
export const MODES = [
  { id: "system", label: "跟随系统" },
  { id: "light", label: "浅色" },
  { id: "dark", label: "深色" }
];

/**
 * 点击按钮时的下一档。
 * @param {string} id
 * @returns {string}
 */
export function nextMode(id) {
  const index = MODES.findIndex((mode) => mode.id === id);
  return MODES[(index + 1) % MODES.length].id;
}

export const STORAGE_KEY = "magpie-theme";

/**
 * @param {string | null | undefined} id
 * @returns {Theme}
 */
export function themeById(id) {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0];
}
