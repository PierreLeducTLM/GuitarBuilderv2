import type { SummaryDrawing, SummaryValue } from "@gb/db";
import { type ThemeTokens, themes } from "@gb/ui/tokens";
import type { ReactNode } from "react";
import type { Face, PictureFonts } from "./fonts";
import { DRAWING, fitSize, wrap } from "./layout";

/** Cards always have the app's dark look (build-summary-cards: Card Pictures). */
export const INK: ThemeTokens = themes.dark;
const { width: W, height: H } = DRAWING;

export const FAMILY: Record<Face, { fontFamily: string; fontWeight: 400 | 700 }> = {
  words: { fontFamily: "Space Grotesk", fontWeight: 400 },
  wordsBold: { fontFamily: "Space Grotesk", fontWeight: 700 },
  figures: { fontFamily: "JetBrains Mono", fontWeight: 400 },
  figuresBold: { fontFamily: "JetBrains Mono", fontWeight: 700 },
};

interface LabelProps {
  /** Left edge, centre or right edge, by `anchor`; and the middle of the text's height. */
  x: number;
  y: number;
  anchor?: "start" | "middle" | "end";
  size?: number;
  color?: string;
  face?: Face;
  /** Widest the label may be. */
  max?: number;
  children: string;
}

/**
 * A drawing's shapes and labels, in a 920 by 400 space scaled by `scale`. `next/og`
 * cannot draw text inside an SVG, so labels are laid over it.
 */
export function Drawing({
  drawing,
  scale,
  fonts,
}: {
  drawing: SummaryDrawing;
  scale: number;
  fonts: PictureFonts;
}) {
  const label = (key: string, props: LabelProps) => {
    const { x, y, anchor = "middle", color = INK.fgDim, face = "figures", max = 400 } = props;
    const text = fonts.drawable(props.children, face);
    const size = fitSize(fonts, text, face, props.size ?? 28, max) * scale;
    const width = max * scale;
    const left = x * scale - (anchor === "start" ? 0 : anchor === "middle" ? width / 2 : width);
    return (
      <div
        key={key}
        style={{
          position: "absolute",
          display: "flex",
          left,
          top: y * scale - size * 0.66,
          width,
          justifyContent:
            anchor === "start" ? "flex-start" : anchor === "middle" ? "center" : "flex-end",
          fontSize: size,
          lineHeight: 1.32,
          whiteSpace: "nowrap",
          color,
          ...FAMILY[face],
        }}
      >
        {text}
      </div>
    );
  };
  const { shapes, labels } = draw(drawing, label, fonts);
  return (
    <div style={{ display: "flex", position: "relative", width: W * scale, height: H * scale }}>
      {/* biome-ignore lint/a11y/noSvgWithoutTitle: part of a PNG; the page names the picture */}
      <svg width={W * scale} height={H * scale} viewBox={`0 0 ${W} ${H}`}>
        {shapes}
      </svg>
      {labels}
    </div>
  );
}

type DrawLabel = (key: string, props: LabelProps) => ReactNode;

const line = (points: readonly (readonly [number, number])[]) =>
  points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");

// Plain functions: `next/og` takes no component inside an SVG.
const trace = (d: string, color: string = INK.amber) => (
  <g>
    <path d={d} fill="none" stroke={color} strokeWidth={12} strokeLinejoin="round" opacity={0.18} />
    <path d={d} fill="none" stroke={color} strokeWidth={4} strokeLinejoin="round" />
  </g>
);

const grid = () => (
  <path
    d={[
      ...Array.from({ length: 11 }, (_, i) => `M${i * 92} 0V${H}`),
      ...Array.from({ length: 6 }, (_, i) => `M0 ${i * 80}H${W}`),
    ].join(" ")}
    stroke={INK.grid}
    strokeWidth={2}
    fill="none"
  />
);

function draw(
  drawing: SummaryDrawing,
  label: DrawLabel,
  fonts: PictureFonts,
): { shapes: ReactNode; labels: ReactNode } {
  switch (drawing.type) {
    case "spectrum":
      return spectrum(drawing, label);
    case "gap":
      return {
        shapes: (
          <g>
            {grid()}
            {trace("M170 290 C400 290 480 120 750 120")}
            {[
              [170, 290],
              [750, 120],
            ].map(([x, y]) => (
              <g key={x}>
                <circle cx={x} cy={y} r={26} fill={INK.amber} opacity={0.2} />
                <circle cx={x} cy={y} r={12} fill={INK.amber} />
              </g>
            ))}
          </g>
        ),
        labels: [
          label("a", {
            x: 170,
            y: 228,
            size: 34,
            color: INK.fg,
            max: 330,
            children: drawing.from.text,
          }),
          label("b", { x: 170, y: 345, max: 330, children: drawing.from.label }),
          label("c", {
            x: 750,
            y: 58,
            size: 34,
            color: INK.fg,
            max: 330,
            children: drawing.to.text,
          }),
          label("d", { x: 750, y: 175, max: 330, children: drawing.to.label }),
          label("e", { x: 540, y: 290, size: 38, color: INK.amber, children: drawing.gap }),
        ],
      };
    case "decay":
      return decay(drawing.waves, label);
    case "bars": {
      const largest = Math.max(...drawing.bars.map((bar) => bar.value), 0.001);
      const sizes = drawing.bars.map((bar) => (240 * bar.value) / largest);
      const at = (i: number) => 130 + i * 390;
      const ink = (i: number) => (i === drawing.bars.length - 1 ? INK.amber : INK.fgDim);
      return {
        shapes: (
          <g>
            {grid()}
            {sizes.map((size, i) => (
              <g key={at(i)}>
                <rect
                  x={at(i)}
                  y={320 - size}
                  width={270}
                  height={size}
                  fill={ink(i)}
                  opacity={0.16}
                />
                <rect
                  x={at(i)}
                  y={320 - size}
                  width={270}
                  height={size}
                  fill="none"
                  stroke={ink(i)}
                  strokeWidth={4}
                />
              </g>
            ))}
          </g>
        ),
        labels: drawing.bars.flatMap((bar, i) => [
          label(`v${i}`, {
            x: at(i) + 135,
            y: 200,
            size: 38,
            color: INK.fg,
            max: 250,
            children: bar.text,
          }),
          label(`l${i}`, { x: at(i) + 135, y: 358, color: ink(i), max: 380, children: bar.label }),
        ]),
      };
    }
    case "support": {
      // A plate of 720 on supports at 22.4 % of its length from each end.
      const inset = 0.224 * 720;
      const [left, right] = [100 + inset, 820 - inset];
      return {
        shapes: (
          <g>
            {grid()}
            <path d="M100 190H820V216H100Z" fill={INK.amber} opacity={0.2} />
            <path d="M100 190H820V216H100Z" fill="none" stroke={INK.amber} strokeWidth={4} />
            {[left, right].map((x) => (
              <circle
                key={x}
                cx={x}
                cy={240}
                r={22}
                fill={INK.panel}
                stroke={INK.amber}
                strokeWidth={4}
              />
            ))}
            <path
              d="M460 80V172M446 154L460 172L474 154"
              stroke={INK.fg}
              strokeWidth={4}
              fill="none"
            />
            <path
              d={`M100 280V312M${left} 280V312M100 296H${left}M820 280V312M${right} 280V312M820 296H${right}M100 120V150M820 120V150M100 135H400M520 135H820`}
              stroke={INK.fgDim}
              strokeWidth={3}
              fill="none"
            />
          </g>
        ),
        labels: [
          label("a", {
            x: 100 + inset / 2,
            y: 344,
            size: 32,
            color: INK.amber,
            max: 260,
            children: drawing.distance,
          }),
          label("b", {
            x: 820 - inset / 2,
            y: 344,
            size: 32,
            color: INK.amber,
            max: 260,
            children: drawing.distance,
          }),
          label("c", {
            x: 250,
            y: 98,
            size: 32,
            color: INK.fg,
            max: 280,
            children: drawing.length,
          }),
        ],
      };
    }
    case "outline": {
      // Laid on its side: the plan runs down from the neck, the card is wide.
      const [x, y, w, h] = drawing.box;
      const fit = Math.min((W - 60) / h, (H - 40) / w);
      const [cx, cy] = [y + h / 2, -(x + w / 2)];
      const place = `translate(${W / 2} ${H / 2}) scale(${fit}) translate(${-cx} ${-cy}) rotate(-90)`;
      return {
        shapes: (
          <g>
            {grid()}
            <g transform={place}>
              <path d={drawing.path} fill={INK.amber} opacity={0.14} />
              <path d={drawing.path} fill="none" stroke={INK.amber} strokeWidth={4 / fit} />
            </g>
          </g>
        ),
        labels: null,
      };
    }
    case "readouts":
      return readouts(drawing.values, label, fonts);
  }
}

function spectrum(
  { points, marks }: Extract<SummaryDrawing, { type: "spectrum" }>,
  label: DrawLabel,
) {
  const [low, high] = [points[0]?.[0] ?? 0, points.at(-1)?.[0] ?? 1];
  const loudest = Math.max(...points.map(([, level]) => level));
  const x = (f: number) => ((f - low) / Math.max(1, high - low)) * W;
  // 45 dB from the loudest point down to the axis.
  const y = (level: number) => 80 + Math.min(1, (loudest - level) / 45) * 265;
  const levelAt = (f: number) =>
    points.reduce((best, p) => (Math.abs(p[0] - f) < Math.abs(best[0] - f) ? p : best), [
      Number.POSITIVE_INFINITY,
      0,
    ] as [number, number])[1];
  const step = high - low > 500 ? 100 : 50;
  const ticks = Array.from({ length: Math.floor(high / step) + 1 }, (_, i) => i * step).filter(
    (f) => x(f) >= 40 && x(f) <= W - 40,
  );
  const placed = marks.map((mark, i) => ({
    ...mark,
    x: Math.min(W, Math.max(0, x(mark.value))),
    y: y(levelAt(mark.value)),
    ink: i === marks.length - 1 ? INK.amber : INK.fgDim,
  }));
  const lowest = placed.length > 1 ? Math.min(...placed.map((p) => p.x)) : -1;
  return {
    shapes: (
      <g>
        {grid()}
        {points.length > 1
          ? trace(line(points.map(([f, level]) => [x(f), y(level)] as const)))
          : null}
        {placed.map((p) => (
          <g key={p.value}>
            <path d={`M${p.x} 40V345`} stroke={p.ink} strokeWidth={3} strokeDasharray="6 8" />
            <circle cx={p.x} cy={p.y} r={11} fill={p.ink} />
          </g>
        ))}
      </g>
    ),
    labels: [
      ...ticks.map((f) =>
        label(`t${f}`, { x: x(f), y: 374, size: 26, max: 90, children: String(f) }),
      ),
      ...placed.map((p) => {
        const left = p.x === lowest ? p.x > 260 : p.x > W - 290;
        return label(`m${p.value}`, {
          x: left ? p.x - 20 : p.x + 20,
          y: p.x === lowest && !left ? 78 : 36,
          anchor: left ? "end" : "start",
          size: 34,
          color: p.ink === INK.amber ? INK.fg : INK.fgDim,
          max: 270,
          children: p.text,
        });
      }),
    ],
  };
}

function decay(waves: Extract<SummaryDrawing, { type: "decay" }>["waves"], label: DrawLabel) {
  const width = waves.length > 1 ? 440 : W;
  const most = Math.max(...waves.map((wave) => wave.q), 1);
  const at = (i: number) => i * (W - width);
  const ink = (i: number) => (i === waves.length - 1 ? INK.amber : INK.fgDim);
  const ring = (q: number, left: number) => {
    const span = width - 60;
    // The same time scale for every wave: the longest has faded to 2 % at its end.
    return line(
      Array.from({ length: Math.round(span / 1.5) + 1 }, (_, i) => {
        const along = (i * 1.5) / span;
        const fade = Math.exp((-3.9 * along * most) / Math.max(q, 1));
        return [left + 30 + i * 1.5, 265 - 88 * fade * Math.sin(i * 0.48)] as const;
      }),
    );
  };
  return {
    shapes: (
      <g>
        {waves.map((wave, i) => (
          <g key={at(i)}>
            <rect
              x={at(i) + 2}
              y={22}
              width={width - 4}
              height={356}
              rx={22}
              fill={INK.panel}
              stroke={i === waves.length - 1 ? INK.amber : INK.line}
              strokeWidth={4}
            />
            {trace(ring(wave.q, at(i)), ink(i))}
          </g>
        ))}
      </g>
    ),
    labels: waves.flatMap((wave, i) => [
      label(`l${i}`, {
        x: at(i) + 30,
        y: 66,
        anchor: "start",
        size: 26,
        color: ink(i),
        children: wave.label,
      }),
      label(`v${i}`, {
        x: at(i) + 30,
        y: 120,
        anchor: "start",
        size: 38,
        color: INK.fg,
        max: 380,
        children: wave.text,
      }),
    ]),
  };
}

/** Up to four values in a row, seven on the last card; a value without text is a caption. */
function readouts(values: readonly SummaryValue[], label: DrawLabel, fonts: PictureFonts) {
  const tiles = values.filter((value) => value.text);
  const captions = values.filter((value) => !value.text && value.label);
  const columns = tiles.length > 4 ? 4 : Math.max(1, tiles.length);
  const rows = Math.ceil(tiles.length / columns);
  const gap = 20;
  const width = (W - gap * (columns - 1)) / columns;
  const height = rows > 1 ? (H - 60 - gap) / 2 : 280;
  const top = (H - rows * height - (rows - 1) * gap) / 2;
  const place = (i: number) => ({
    x: (i % columns) * (width + gap),
    y: top + Math.floor(i / columns) * (height + gap),
  });
  const inner = width - 48;
  return {
    shapes: (
      <g>
        {tiles.map((tile, i) => (
          <rect
            key={`${tile.label}${tile.text}`}
            x={place(i).x + 2}
            y={place(i).y}
            width={width - 4}
            height={height}
            rx={22}
            fill={INK.panel}
            stroke={INK.line}
            strokeWidth={4}
          />
        ))}
      </g>
    ),
    labels: tiles.flatMap((tile, i) => {
      const { x, y } = place(i);
      const middle = x + width / 2;
      const names = [tile.label, ...(tiles.length === 1 ? captions.map((c) => c.label) : [])]
        .filter(Boolean)
        .flatMap((name) => wrap(fonts, name, "words", 27, inner))
        .slice(0, 4);
      const start = y + height / 2 - names.length * 19;
      const size = columns === 1 ? 84 : 46;
      // "182.3 → 197.7 Hz" takes two lines rather than become too small to read.
      const arrow = tile.text.indexOf("→");
      const split = arrow > 0 && fitSize(fonts, tile.text, "figuresBold", size, inner) < 30;
      const lines = split
        ? [tile.text.slice(0, arrow + 1), tile.text.slice(arrow + 1).trim()]
        : [tile.text];
      return [
        ...lines.map((text, n) =>
          label(`v${i}-${n}`, {
            x: middle,
            y: start + (n - (lines.length - 1) / 2) * 44,
            size: split ? 34 : size,
            color: INK.amber,
            face: "figuresBold",
            max: inner,
            children: text,
          }),
        ),
        ...names.map((name, n) =>
          label(`n${i}-${n}`, {
            x: middle,
            y: start + (columns === 1 ? 78 : 52) + n * 36,
            size: 27,
            face: "words",
            max: inner,
            children: name,
          }),
        ),
      ];
    }),
  };
}
