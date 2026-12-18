// 시간표로 '다음 회차'를 계산한다. 계절에만 하는 곳은 쉬는 철도 알려 준다. 모두 한국 시각.
export interface ShowSet { months: number[]; times: string[] }      // months 1–12, times 'HH:MM'
export interface Showtime { season: { from: string; to: string }; length: number; sets: ShowSet[] } // from/to 'MM-DD'

const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const pad = (n: number) => String(n).padStart(2, '0');

/** 한국 시각의 연·월·일·분 */
export function seoulParts(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day), min: Number(p.hour) * 60 + Number(p.minute) };
}
/** 'YYYY-MM-DDTHH:MM'(한국 시각)을 Date 로 */
export const fromSeoul = (s: string) => new Date(`${s}:00+09:00`);

const waitText = (n: number) => (n < 60 ? `${n}분 뒤` : n % 60 ? `${Math.floor(n / 60)}시간 ${n % 60}분 뒤` : `${n / 60}시간 뒤`);

export type ShowState = 'on' | 'today' | 'later' | 'off';
/** on: 지금 하는 중, today: 오늘 남은 회차, later: 시즌 중 다른 날, off: 쉬는 철 */
export function nextShow(s: Showtime, now = new Date()): { state: ShowState; title: string; text: string } {
  const t = seoulParts(now);
  const inSeason = (m: number, d: number) => { const md = `${pad(m)}-${pad(d)}`; return md >= s.season.from && md <= s.season.to; };
  const todayIn = inSeason(t.m, t.d);
  for (let k = 0; k < 400; k++) {
    const day = new Date(Date.UTC(t.y, t.m - 1, t.d + k));
    const m = day.getUTCMonth() + 1, d = day.getUTCDate();
    if (!inSeason(m, d)) continue;
    const set = s.sets.find((x) => x.months.includes(m));
    if (!set) continue;
    for (const time of set.times) {
      const start = toMin(time);
      if (k === 0 && t.min >= start + s.length) continue;
      if (k === 0 && t.min >= start) {
        const end = start + s.length;
        return { state: 'on', title: '지금 하고 있어요', text: `${pad(Math.floor(end / 60))}:${pad(end % 60)}까지 · ${end - t.min}분 남음` };
      }
      if (k === 0) return { state: 'today', title: `다음 회차 ${time}`, text: waitText(start - t.min) };
      const when = k === 1 ? '내일' : `${m}월 ${d}일`;
      const back = `${when} ${time}에 다시 시작${k > 1 ? ` · ${k}일 뒤` : ''}`;
      if (!todayIn) return { state: 'off', title: '지금은 쉬는 철이에요', text: back };
      const tm = new Date(Date.UTC(t.y, t.m - 1, t.d + 1));
      if (!inSeason(tm.getUTCMonth() + 1, tm.getUTCDate())) return { state: 'off', title: '올해 운영이 끝났어요', text: back };
      return { state: 'later', title: '오늘 회차는 끝났어요', text: `다음은 ${when} ${time}` };
    }
  }
  return { state: 'off', title: '다음 회차를 찾지 못했어요', text: '' };
}

/** 3월 15일 – 10월 31일 */
export const seasonText = (s: Showtime) => {
  const f = (md: string) => `${Number(md.slice(0, 2))}월 ${Number(md.slice(3))}일`;
  return `${f(s.season.from)} – ${f(s.season.to)}`;
};
