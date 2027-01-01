import { memo, useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';

import { layoutPlate, mulberry, PLATE_RADIUS, vegFor, type SliceKind } from '@/brand/snit';
import { Colors, Veg } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

/** Bladet fra logoet, tegnet fra stilken. */
const LEAF = 'M0 0C3 -12 14 -19 30 -17C27 -4 15 3 0 0Z';

type Palette = Record<keyof (typeof Veg)['light'] | 'beet' | 'dild' | 'paper', string>;

function usePalette(): Palette {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { ...Veg[scheme], beet: Colors[scheme].beet, dild: Colors[scheme].leaf, paper: Colors[scheme].background };
}

const f2 = (v: number) => Number(v.toFixed(2));
const deg = (a: number) => (a * Math.PI) / 180;

/** Ét snit tegnet om (0, 0) med radius r. Overført fra prototypens slice(). */
function Slice({ kind, r, c }: { kind: SliceKind; r: number; c: Palette }) {
  switch (kind) {
    case 'roedbede':
      return (
        <G>
          <Circle r={r} fill={c.beet} />
          <Circle r={r * 0.56} fill="none" stroke={c.plate} strokeWidth={r * 0.2} opacity={0.9} />
          <Circle r={r * 0.2} fill="none" stroke={c.plate} strokeWidth={r * 0.08} opacity={0.5} />
        </G>
      );
    case 'gulerod':
      return (
        <G>
          <Circle r={r} fill={c.gulerod} />
          <Circle r={r * 0.55} fill={c.gulerodLys} />
          <G stroke={c.gulerod} strokeWidth={r * 0.07} strokeLinecap="round">
            {[0, 60, 120, 180, 240, 300].map((a) => (
              <Line key={a} x1={0} y1={0} x2={f2(Math.cos(deg(a)) * r * 0.45)} y2={f2(Math.sin(deg(a)) * r * 0.45)} />
            ))}
          </G>
        </G>
      );
    case 'agurk':
      return (
        <G>
          <Circle r={r} fill={c.dild} />
          <Circle r={r * 0.82} fill={c.agurk} />
          {[0, 72, 144, 216, 288].map((a) => {
            const x = f2(Math.cos(deg(a)) * r * 0.38);
            const y = f2(Math.sin(deg(a)) * r * 0.38);
            return (
              <Ellipse
                key={a}
                cx={x}
                cy={y}
                rx={r * 0.08}
                ry={r * 0.15}
                transform={`rotate(${a + 90} ${x} ${y})`}
                fill={c.plate}
                opacity={0.85}
              />
            );
          })}
        </G>
      );
    case 'citron': {
      const R = r * 0.74;
      return (
        <G>
          <Circle r={r} fill={c.citron} />
          <Circle r={r * 0.84} fill={c.plate} opacity={0.55} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a = deg(i * 45);
            const b = deg(i * 45 + 38);
            return (
              <Path
                key={i}
                d={`M0 0L${f2(Math.cos(a) * R)} ${f2(Math.sin(a) * R)}A${R} ${R} 0 0 1 ${f2(Math.cos(b) * R)} ${f2(Math.sin(b) * R)}Z`}
                fill={c.citron}
              />
            );
          })}
        </G>
      );
    }
    case 'tomat':
      return (
        <G>
          <Circle r={r} fill={c.tomat} />
          <Path
            d={`M${-r * 0.62} 0A${r * 0.62} ${r * 0.62} 0 0 1 ${r * 0.62} 0Z`}
            fill={c.tomat}
            stroke={c.plate}
            strokeOpacity={0.4}
            strokeWidth={r * 0.06}
          />
          {[
            [-0.35, -0.3],
            [0.35, -0.3],
            [-0.35, 0.32],
            [0.35, 0.32],
          ].map(([x, y]) => (
            <Ellipse key={`${x}${y}`} cx={x * r} cy={y * r} rx={r * 0.16} ry={r * 0.22} fill={c.plate} opacity={0.38} />
          ))}
        </G>
      );
    case 'loeg':
      return (
        <G>
          <Circle r={r} fill={c.loeg} />
          {[0.78, 0.56, 0.34].map((k) => (
            <Circle key={k} r={r * k} fill="none" stroke={c.plate} strokeWidth={r * 0.08} opacity={0.85} />
          ))}
        </G>
      );
    case 'kartoffel':
      return (
        <G>
          <Ellipse rx={r} ry={r * 0.82} fill={c.kartoffel} />
          <Ellipse rx={r * 0.82} ry={r * 0.64} fill={c.plate} opacity={0.28} />
          <Circle cx={r * 0.3} cy={-r * 0.25} r={r * 0.06} fill={c.brun} opacity={0.5} />
          <Circle cx={-r * 0.35} cy={r * 0.2} r={r * 0.05} fill={c.brun} opacity={0.5} />
        </G>
      );
    case 'kylling':
      return (
        <G>
          <Path
            d={`M${-r} ${-r * 0.2}C${-r} ${-r * 0.95} ${r * 0.2} ${-r * 1.05} ${r * 0.6} ${-r * 0.45}C${r * 0.95} 0 ${r * 0.8} ${r * 0.7} ${r * 0.1} ${r * 0.75}C${-r * 0.5} ${r * 0.8} ${-r} ${r * 0.45} ${-r} ${-r * 0.2}Z`}
            fill={c.brun}
          />
          <Path
            d={`M${-r * 0.6} ${-r * 0.3}C${-r * 0.4} ${-r * 0.65} ${r * 0.1} ${-r * 0.7} ${r * 0.35} ${-r * 0.35}`}
            fill="none"
            stroke={c.gulerodLys}
            strokeWidth={r * 0.12}
            strokeLinecap="round"
            opacity={0.7}
          />
        </G>
      );
    case 'laks':
      return (
        <G>
          <Rect x={-r} y={-r * 0.62} width={r * 2} height={r * 1.24} rx={r * 0.3} fill={c.laks} />
          {[-0.45, 0, 0.45].map((x) => (
            <Path
              key={x}
              d={`M${x * r - r * 0.12} ${-r * 0.5}Q${x * r + r * 0.12} 0 ${x * r - r * 0.12} ${r * 0.5}`}
              fill="none"
              stroke={c.plate}
              strokeWidth={r * 0.09}
              opacity={0.6}
              strokeLinecap="round"
            />
          ))}
        </G>
      );
    case 'frikadelle':
      return (
        <G>
          <Ellipse rx={r} ry={r * 0.86} fill={c.brun} />
          <Ellipse rx={r * 0.7} ry={r * 0.58} fill={c.laks} opacity={0.55} />
        </G>
      );
    case 'dild':
      return (
        <G transform={`rotate(-30) scale(${r / 16})`}>
          <Path d={LEAF} transform="translate(-14 6)" fill={c.dild} />
        </G>
      );
    case 'pasta':
      return (
        <G>
          <Circle r={r * 1.05} fill={c.tomat} opacity={0.9} />
          {[0, 1, 2, 3, 4].map((i) => {
            const y = (i - 2) * r * 0.32;
            return (
              <Path
                key={i}
                d={`M${-r} ${y}q${r * 0.25} ${-r * 0.22} ${r * 0.5} 0t${r * 0.5} 0t${r * 0.5} 0t${r * 0.5} 0`}
                fill="none"
                stroke={c.pasta}
                strokeWidth={r * 0.16}
                strokeLinecap="round"
              />
            );
          })}
        </G>
      );
    case 'tortilla':
      return (
        <G>
          <Path d={`M${-r} ${r * 0.25}A${r} ${r} 0 0 1 ${r} ${r * 0.25}Z`} fill={c.kartoffel} />
          <Path
            d={`M${-r * 0.8} ${r * 0.1}Q0 ${-r * 0.55} ${r * 0.8} ${r * 0.1}`}
            fill="none"
            stroke={c.tomat}
            strokeWidth={r * 0.2}
            strokeLinecap="round"
          />
          <Path
            d={`M${-r * 0.6} ${r * 0.05}Q0 ${-r * 0.3} ${r * 0.6} ${r * 0.05}`}
            fill="none"
            stroke={c.agurk}
            strokeWidth={r * 0.14}
            strokeLinecap="round"
          />
        </G>
      );
    case 'ris': {
      const rr = mulberry(7);
      const grains = Array.from({ length: 26 }, () => {
        const a = rr() * 6.283;
        const d = Math.sqrt(rr()) * r * 0.9;
        return { x: f2(Math.cos(a) * d), y: f2(Math.sin(a) * d), rot: Math.round(rr() * 180) };
      });
      return (
        <G>
          <Circle r={r} fill={c.paper} />
          {grains.map((g, i) => (
            <Ellipse
              key={i}
              cx={g.x}
              cy={g.y}
              rx={r * 0.12}
              ry={r * 0.05}
              transform={`rotate(${g.rot} ${g.x} ${g.y})`}
              fill={c.plateRim}
            />
          ))}
        </G>
      );
    }
    case 'salat':
      return (
        <G>
          <Path d={LEAF} transform={`translate(${-r} ${r * 0.3}) scale(${r / 15}) rotate(-20)`} fill={c.agurk} />
          <Path d={LEAF} transform={`translate(${-r * 0.6} ${r * 0.6}) scale(${r / 17}) rotate(-60)`} fill={c.dild} />
        </G>
      );
  }
}

type PlateProps = {
  /** Rettens navn. Samme navn giver altid samme tallerken. */
  dish: string;
  /** Højden i punkter. */
  size: number;
  /** Bred udgave med bord på begge sider, til toppen af et kort. */
  wide?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * En snit-tallerken: rettens råvarer skåret igennem og lagt på en tallerken, i stedet for et madfoto.
 * Kun til illustration. Grøntsagsfarverne må ikke bruges andre steder.
 */
export const Plate = memo(function Plate({ dish, size, wide, style }: PlateProps) {
  const c = usePalette();
  const items = useMemo(() => layoutPlate(dish), [dish]);
  const [vx, vw] = wide ? [-10, 120] : [0, 100];
  const [vy, vh] = wide ? [-1, 102] : [0, 100];
  const width = Math.round((size * vw) / vh);

  return (
    <View style={[{ width, height: size }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={size} viewBox={`${vx} ${vy} ${vw} ${vh}`}>
        <Circle cx={52} cy={53.5} r={PLATE_RADIUS} fill="#000" opacity={0.08} />
        <Circle cx={50} cy={50} r={PLATE_RADIUS} fill={c.plate} />
        <Circle cx={50} cy={50} r={38.5} fill="none" stroke={c.plateRim} strokeWidth={1} />
        {items.map((it, i) => (
          <G key={i} transform={`translate(${f2(50 + it.x)} ${f2(50 + it.y)}) rotate(${Math.round(it.rot)})`}>
            <Slice kind={it.kind} r={it.r} c={c} />
          </G>
        ))}
      </Svg>
    </View>
  );
});

/** Et bånd med bordfarve og tallerkenen i midten, til toppen af et kort. */
export function PlateBand({ dish, height = 132 }: { dish: string; height?: number }) {
  const c = usePalette();
  return (
    <View style={{ height, backgroundColor: c.table, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <Plate dish={dish} size={height - 16} />
    </View>
  );
}

/** Dagens grøntsag som ét snit, til ugeoversigten. Ringen markerer i dag. */
export function DaySlice({ dish, size = 40, today = false }: { dish: string; size?: number; today?: boolean }) {
  const c = usePalette();
  const ink = Colors[useColorScheme() === 'dark' ? 'dark' : 'light'].text;
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="-32 -32 64 64">
        <Slice kind={vegFor(dish)} r={26} c={c} />
        {today && <Circle r={30} fill="none" stroke={ink} strokeWidth={4} />}
      </Svg>
    </View>
  );
}
