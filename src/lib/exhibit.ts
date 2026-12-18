// 전시 기간으로 '지금 하는지'를 계산한다. 날짜는 한국 날짜로 본다.
export interface ExhibitDates { start: string; end: string }   // YYYY-MM-DD

export const seoulToday = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(d); // 'YYYY-MM-DD'
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const md = (s: string) => `${Number(s.slice(5, 7))}월 ${Number(s.slice(8, 10))}일`;

/** now: 진행 중, soon: 시작 전, past: 끝남. text 는 화면에 붙일 짧은 말 */
export function exhibitState(e: ExhibitDates, today = seoulToday()): { state: 'now' | 'soon' | 'past'; text: string } {
  if (today < e.start) { const n = days(today, e.start); return { state: 'soon', text: n === 1 ? '내일 시작' : `${md(e.start)} 시작 · ${n}일 뒤` }; }
  if (today > e.end) return { state: 'past', text: '끝났어요' };
  const n = days(today, e.end);
  return { state: 'now', text: n === 0 ? '오늘이 마지막 날' : `${n}일 남음 · ${md(e.end)}까지` };
}

/** 2026-12-10 ~ 2027-03-28 → 2026. 12. 10 – 2027. 3. 28 */
export const rangeText = (e: ExhibitDates) => {
  const f = (s: string) => `${s.slice(0, 4)}. ${Number(s.slice(5, 7))}. ${Number(s.slice(8, 10))}`;
  return `${f(e.start)} – ${f(e.end)}`;
};
