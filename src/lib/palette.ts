/**
 * Chart palette — jewel tones (sapphire, antique gold, emerald, amethyst, garnet, teal,
 * copper), validated with the dataviz palette validator against the dark surface #0d0e11:
 * all inside the dark lightness band, chroma ≥ 0.1, adjacent CVD ΔE ≥ 8.4, normal-vision
 * ΔE ≥ 17, contrast ≥ 3:1. Fixed order: colour follows the entity, never its rank.
 */
export const SERIES = ["#4f7fe8", "#b8872f", "#1f9e78", "#a070e6", "#d0506e", "#2c9fb8", "#c7683a"] as const;

export const CHART = {
  ink: "#f4efe6",
  ink2: "#aba496",
  ink3: "#8a8477",
  grid: "rgba(244,239,230,0.05)",
  axis: "rgba(244,239,230,0.10)",
  surface: "#0d0e11",
  /** Net worth is the single emphasized series: champagne, drawn with a gradient + glow. */
  netWorth: "#e6c47e",
  netWorthDeep: "#b8872f",
  assets: SERIES[0],
  liabilities: SERIES[4],
  income: SERIES[0],
  spend: SERIES[6],
  pos: "#52c49a",
  neg: "#ec6f6a",
  gold: "#d4af6a",
} as const;
