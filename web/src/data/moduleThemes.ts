/** iOS `ModuleTheme` gradients (tint → secondary). */
export const MODULE_THEMES = {
  health: { tint: "#db405c", secondary: "#f5786b" },
  work: { tint: "#2178db", secondary: "#4ab3f2" },
  family: { tint: "#f28c21", secondary: "#fabd4d" },
  language: { tint: "#734dd9", secondary: "#a87afa" },
  auto: { tint: "#148f80", secondary: "#3dc29e" },
  kandas: { tint: "#009ecc", secondary: "#fac72e" },
  safety: { tint: "#cc2e3d", secondary: "#f5734d" },
  budget: { tint: "#0d8c66", secondary: "#59c78c" },
  city: { tint: "#ed6b29", secondary: "#fab33d" },
} as const;

export type ModuleThemeID = keyof typeof MODULE_THEMES;
export const gradientOf = (id: ModuleThemeID) => `linear-gradient(135deg, ${MODULE_THEMES[id].tint}, ${MODULE_THEMES[id].secondary})`;
