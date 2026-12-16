// 예산과 인원에 맞는 메뉴 조합을 고른다. 방문자 브라우저에서 실행되며 외부로 보내는 것은 없다.
// 점수는 사람이 리뷰를 읽고 센 '좋았다/아쉬웠다' 수(food.menu)에서 나온다. docs/DATA.md §맛
import type { MenuItem } from './data';

export interface Pick { item: MenuItem; count: number }
export interface Result { picks: Pick[]; total: number; pieces: number; target: number }

/** 좋은 평 비율(수가 적으면 가운데로 당김)에 언급 수를 조금 더한 값 */
export const score = (m: MenuItem) => ((m.good + 1) / (m.good + m.bad + 2)) * (1 + Math.log2(1 + m.good + m.bad) / 4);

/** 추천 후보: 가격을 알고, 좋은 평이 아쉬운 평보다 많은 메뉴 */
export const candidates = (menu: MenuItem[]) => menu.filter((m) => m.price != null && m.good > m.bad);

/** 같은 메뉴를 거듭 고를수록 값어치를 낮춰, 여러 메뉴를 나눠 먹는 조합이 나오게 한다 */
const REPEAT = 0.7;

export function pickMenu(menu: MenuItem[], budget: number, people: number, perPerson = 1): Result {
  const target = people * perPerson;
  const items = candidates(menu);
  type State = { value: number; total: number; pieces: number; counts: number[] };
  let states = new Map<string, State>([['0|0', { value: 0, total: 0, pieces: 0, counts: [] }]]);
  for (const item of items) {
    const next = new Map<string, State>();
    for (const s of states.values()) {
      let gain = 0;
      for (let k = 0; s.pieces + k <= target && s.total + k * item.price! <= budget; k++) {
        if (k > 0) gain += score(item) * REPEAT ** (k - 1);
        const n = { value: s.value + gain, total: s.total + k * item.price!, pieces: s.pieces + k, counts: [...s.counts, k] };
        const key = `${n.pieces}|${n.total}`;
        if (n.value > (next.get(key)?.value ?? -1)) next.set(key, n);
      }
    }
    states = next;
  }
  // 먼저 인원만큼 채우고, 그다음 평이 좋은 조합, 같으면 싼 쪽
  const best = [...states.values()].sort((a, b) => b.pieces - a.pieces || b.value - a.value || a.total - b.total)[0];
  const picks = items.map((item, i) => ({ item, count: best?.counts[i] ?? 0 })).filter((p) => p.count > 0).sort((a, b) => score(b.item) - score(a.item));
  return { picks, total: best?.total ?? 0, pieces: best?.pieces ?? 0, target };
}
