/**
 * 主题注册表：全站唯一一份主题名单。
 * 组件、引导脚本、meta 颜色都从这里派生；新增主题只改这里 + tokens.css。
 * @module
 */

/**
 * @typedef {object} Theme
 * @property {string | null} id        null 表示「跟随系统」
 * @property {string} label
 * @property {string | null} metaColor 浏览器 UI 颜色
 * @property {boolean | null} dark
 */

/** @type {Theme[]} */
export const THEMES = [
  { id: "light", label: "浅色", metaColor: "#fbfbfc", dark: false },
  { id: "dark", label: "深色", metaColor: "#0a0a0c", dark: true }
];

export const STORAGE_KEY = "magpie-theme";

/**
 * 二态切换：深色 → 浅色，其余一律回深色。
 * @param {string} id
 * @returns {string}
 */
export function toggleTarget(id) {
  return id === "dark" ? "light" : "dark";
}

/**
 * @param {string | null | undefined} id
 * @returns {Theme}
 */
export function themeById(id) {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0];
}
