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
  { id: null, label: "跟随系统", metaColor: null, dark: null },
  { id: "light", label: "浅色", metaColor: "#fbfbfc", dark: false },
  { id: "paper", label: "纸色", metaColor: "#f8f3e9", dark: false },
  { id: "dark", label: "深色", metaColor: "#0a0a0c", dark: true },
  { id: "midnight", label: "夜色", metaColor: "#070c18", dark: true }
];

export const STORAGE_KEY = "magpie-theme";

/** 二态切换：浅色系 → 深色系，深色系 → 浅色。 */
/** @type {Record<string, string>} */
const TOGGLE = { light: "dark", paper: "dark", dark: "light", midnight: "light" };

/**
 * @param {string} id
 * @returns {string}
 */
export function toggleTarget(id) {
  return TOGGLE[id] ?? "dark";
}

/**
 * @param {string | null | undefined} id
 * @returns {Theme}
 */
export function themeById(id) {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0];
}
