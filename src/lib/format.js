/** 两位序号：01、02…（章节编号在 Rail 与 SectionCard 共享）。 */
/** @param {number} value */
export const pad2 = (value) => String(value).padStart(2, "0");
