/**
 * Finish tokens: the colours of the 3D guitar's default finish (spec: guitar-3d-view,
 * Default Finish). They are the same in both themes, because wood does not change with
 * the theme. The 3D view draws its procedural wood grain and its materials from these
 * values only; app code never writes a colour of its own.
 *
 * A wood has a `base` pair (the two ends of its background gradient) and `grain`
 * colours (the darker and lighter lines or figure drawn over it). The values were
 * tuned against the approved reference images in `docs/design/guitar-3d-look/`.
 */

export interface WoodFinish {
  /** Background gradient, from one edge of a board to the other. */
  readonly base: readonly [string, string];
  /** Grain lines and figure drawn over the base. */
  readonly grain: readonly string[];
}

/** The four woods of the default finish, then the species a design can choose (design-woods). */
export const woodNames = [
  "spruce",
  "rosewood",
  "mahogany",
  "ebony",
  "cedar",
  "maple",
  "koa",
  "walnut",
] as const;
export type WoodName = (typeof woodNames)[number];

export const solidNames = [
  "bone",
  "ivoroid",
  "purfling",
  "pearl",
  "endGrain",
  "interior",
  "nickel",
  "chrome",
  "bronze",
  "steel",
  "abalone",
] as const;
export type SolidName = (typeof solidNames)[number];

export const lightNames = ["key", "sky", "ground", "rim", "domeLow", "domeHigh"] as const;
export type LightName = (typeof lightNames)[number];

export interface FinishTokens {
  readonly wood: Readonly<Record<WoodName, WoodFinish>>;
  /** Plain colours: trim, bone and pearl, the inside of the body, and the metals. */
  readonly solid: Readonly<Record<SolidName, string>>;
  /** Tortoiseshell pickguard: a dark base with amber flames. */
  readonly tortoise: WoodFinish;
  /** Rosewood side band, a single tone under its grain. */
  readonly rosewoodSide: string;
  /** The studio: key, sky and ground fill, rim light, and the environment dome. */
  readonly light: Readonly<Record<LightName, string>>;
  /** The stripes of the Reflection lines check. */
  readonly stripes: readonly [string, string];
}

export const finish: FinishTokens = {
  wood: {
    // Sitka spruce: pale gold, with tight straight annual rings and faint silk.
    spruce: { base: ["#D2A96A", "#E0C08A"], grain: ["#966028", "#FFF0D2"] },
    // East Indian rosewood: brown-purple with dark streaks and lighter veins.
    rosewood: { base: ["#4B2014", "#5E2A19"], grain: ["#1C0905", "#8A4426", "#2A0F08"] },
    mahogany: { base: ["#7A3A1E", "#8D4727"], grain: ["#4A1E0C", "#A85A32"] },
    ebony: { base: ["#17120F", "#1D1612"], grain: ["#2C231D", "#0A0807"] },
    // Western red cedar: warm honey brown with darker, wider rings.
    cedar: { base: ["#B5734A", "#C4865A"], grain: ["#7A4226", "#DDA676"] },
    // Hard maple: pale cream with a faint flame.
    maple: { base: ["#E4D0AA", "#EEDDBC"], grain: ["#C0A276", "#FAF1DE"] },
    // Koa: golden brown with dark curl.
    koa: { base: ["#9C5E2A", "#B47439"], grain: ["#5A3014", "#D49752"] },
    // Black walnut: chocolate brown with grey-brown streaks.
    walnut: { base: ["#4C3423", "#5B402E"], grain: ["#2C1C11", "#7A5A40"] },
  },
  solid: {
    bone: "#F2EAD8",
    ivoroid: "#EFE3C8",
    purfling: "#141010",
    pearl: "#F4F1EA",
    endGrain: "#C9A46C",
    interior: "#160D07",
    nickel: "#D9DDE2",
    chrome: "#F0F2F5",
    bronze: "#C99A5B",
    steel: "#E6E8EA",
    abalone: "#5FA6A0",
  },
  tortoise: { base: ["#2A130A", "#2A130A"], grain: ["#B05418"] },
  rosewoodSide: "#53241A",
  light: {
    key: "#FFF3E0",
    sky: "#DFE8FF",
    ground: "#2A1D14",
    rim: "#CFE0FF",
    domeLow: "#07080A",
    domeHigh: "#3A3F47",
  },
  stripes: ["#0B0B0B", "#F4F4F4"],
};

/** Every colour of the finish, flattened with its path, for tests and tooling. */
export function finishColors(tokens: FinishTokens = finish): [string, string][] {
  const list = (path: string, colors: readonly string[]): [string, string][] =>
    colors.map((c, i): [string, string] => [`${path}.${i}`, c]);
  return [
    ...woodNames.flatMap((name) => [
      ...list(`wood.${name}.base`, tokens.wood[name].base),
      ...list(`wood.${name}.grain`, tokens.wood[name].grain),
    ]),
    ...solidNames.map((name): [string, string] => [`solid.${name}`, tokens.solid[name]]),
    ...list("tortoise.base", tokens.tortoise.base),
    ...list("tortoise.grain", tokens.tortoise.grain),
    ["rosewoodSide", tokens.rosewoodSide],
    ...lightNames.map((name): [string, string] => [`light.${name}`, tokens.light[name]]),
    ...list("stripes", tokens.stripes),
  ];
}
