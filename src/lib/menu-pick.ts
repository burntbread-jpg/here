// 예산과 인원에 맞는 메뉴 조합을 고른다. 방문자 브라우저에서 실행되며 외부로 보내는 것은 없다.
// 점수는 사람이 리뷰를 읽고 센 '좋았다/아쉬웠다' 수(food.menu)에서 나온다. docs/DATA.md
import type { MenuItem } from './data';

export interface Pick { item: MenuItem; count: number }
export interface Result { picks: Pick[]; total: number; pieces: number; target: number }

/** 좋은 평 비율(수가 적으면 가운데로 당김)에 언급 수를 조금 더한 값 */
export const score = (m: MenuItem) => ((m.good + 1) / (m.good + m.bad + 2)) * (1 + Math.log2(1 + m.good + m.bad) / 4);

/** 추천 후보: 가격을 알고, 좋은 평이 아쉬운 평보다 많은 메뉴 */
export const candidates = (menu: MenuItem[]) => menu.filter((m) => m.price != null && m.good > m.bad);

/** 같은 메뉴를 거듭 고를수록 값어치를 낮춰, 여러 메뉴를 나눠 먹는 조합이 나오게 한다 */
const REPEAT = 0.7;

export function pickMenu(menu: MenuItem[], budget: number, people: number, perPerson = 1, maxEach = Infinity): Result {
  const target = people * perPerson;
  const items = candidates(menu);
  type State = { value: number; total: number; pieces: number; counts: number[] };
  let states = new Map<string, State>([['0|0', { value: 0, total: 0, pieces: 0, counts: [] }]]);
  for (const item of items) {
    const next = new Map<string, State>();
    for (const s of states.values()) {
      let gain = 0;
      for (let k = 0; k <= maxEach && s.pieces + k <= target && s.total + k * item.price! <= budget; k++) {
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

export interface Plan { picks: Pick[]; total: number; dishes?: Result; meals: Result; unpriced: MenuItem[] }

/**
 * 나눠 먹는 요리(share)가 있는 가게: 요리를 amount명당 1개(같은 요리는 4명당 1개까지) 먼저 고르고, 남은 예산으로 식사를 1인 1개 고른다.
 * 그 밖의 가게: 1인 amount개씩 고른다.
 * unpriced: 평은 좋지만 가격을 몰라 계산에서 빠진 메뉴
 */
export function planMenu(menu: MenuItem[], budget: number, people: number, amount: number): Plan {
  const shared = menu.some((m) => m.share);
  const dishes = shared ? pickMenu(menu.filter((m) => m.share), budget, Math.ceil(people / amount), 1, Math.ceil(people / 4)) : undefined;
  const left = budget - (dishes?.total ?? 0);
  const meals = shared ? pickMenu(menu.filter((m) => !m.share), left, people) : pickMenu(menu, budget, people, amount);
  const unpriced = menu.filter((m) => m.price == null && m.good > m.bad).sort((a, b) => score(b) - score(a));
  return { picks: [...(dishes?.picks ?? []), ...meals.picks], total: (dishes?.total ?? 0) + meals.total, dishes, meals, unpriced };
}
