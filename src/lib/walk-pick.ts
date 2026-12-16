// 길 계산: 가진 시간에 맞는 구간 고르기와 경로 자르기. 지도 라이브러리 없이 서버·브라우저 양쪽에서 쓴다.
import type { WalkStop } from './data';

export interface WalkOption { from: WalkStop; to: WalkStop; m: number; minutes: number }

/** 거리(m)를 걷는 시간(분). pace: 1분에 걷는 거리(m) */
export const walkMinutes = (m: number, pace: number) => Math.round(m / pace);

/** '80' → '1시간 20분' */
export const timeText = (n: number) => (n < 60 ? `${n}분` : `${Math.floor(n / 60)}시간${n % 60 ? ` ${n % 60}분` : ''}`);
export const kmText = (m: number) => `${(m / 1000).toFixed(1)}km`;

const option = (a: WalkStop, b: WalkStop, pace: number, round: boolean): WalkOption => {
  const m = Math.abs(b.at - a.at) * (round ? 2 : 1);
  return { from: a, to: b, m, minutes: walkMinutes(m, pace) };
};

/** 출발 지점에서 시간 안에 닿는 가장 먼 지점을 양쪽 방향으로 하나씩, 먼 쪽부터 돌려준다 */
export function planWalk(stops: WalkStop[], pace: number, from: number, minutes: number, round: boolean): WalkOption[] {
  const a = stops[from];
  const fits = (list: WalkStop[]) => list.map((b) => option(a, b, pace, round)).filter((o) => o.minutes <= minutes).at(-1);
  return [fits(stops.slice(from + 1)), fits(stops.slice(0, from).reverse())].filter((o) => o !== undefined).sort((x, y) => y.m - x.m);
}

/** 출발 지점에서 가장 가까운 지점까지. 시간이 모자랄 때 몇 분부터 되는지 알려 주는 데 쓴다 */
export const nearestStop = (stops: WalkStop[], pace: number, from: number, round: boolean): WalkOption =>
  stops.filter((_, i) => i !== from).map((b) => option(stops[from], b, pace, round)).sort((x, y) => x.m - y.m)[0];

/** 경로에서 시작점 기준 a~b m 구간만 잘라 낸다 */
export function sliceRoute(line: [number, number][], a: number, b: number): [number, number][] {
  const out: [number, number][] = [];
  const r = Math.PI / 180;
  let at = 0;
  for (let i = 1; i < line.length; i++) {
    const p = line[i - 1], q = line[i];
    const d = 6371000 * Math.hypot((q[0] - p[0]) * r * Math.cos(((p[1] + q[1]) / 2) * r), (q[1] - p[1]) * r);
    const cut = (m: number): [number, number] => { const t = d ? (m - at) / d : 0; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
    if (at + d >= a && at <= b) {
      if (!out.length) out.push(cut(Math.max(a, at)));
      out.push(cut(Math.min(b, at + d)));
    }
    at += d;
  }
  return out;
}
