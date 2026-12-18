// 운영 시간으로 '지금 열었나'를 계산한다. 기기 시간대와 상관없이 한국 시간으로 본다.
// close 가 open 보다 이르면 자정을 넘겨 다음 날 그 시각에 닫는다(예: 23:30–12:00).
import type { Hours } from './data';

const DAY = ['일', '월', '화', '수', '목', '금', '토'];
const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const overnight = (h: Hours) => toMin(h.close) <= toMin(h.open);

/** 지금 한국 시각의 요일(0=일)과 하루 중 분 */
export function seoulNow(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), min: Number(p.hour) * 60 + Number(p.minute) };
}

/** 열려 있으면 닫는 시각, 닫혀 있으면 다음에 여는 때를 문장으로 돌려준다 */
export function openStatus(hours: Hours[], now = seoulNow()): { open: boolean; text: string } {
  const yday = (now.day + 6) % 7;
  // 어제 밤에 열어 오늘 아침까지 이어지는 시간
  const carried = hours.find((h) => overnight(h) && h.days.includes(yday) && now.min < toMin(h.close));
  if (carried) return { open: true, text: `${carried.close}에 닫아요` };
  for (const h of hours.filter((x) => x.days.includes(now.day))) {
    if (now.min < toMin(h.open)) continue;
    if (overnight(h)) return { open: true, text: `내일 ${h.close}에 닫아요` };
    if (now.min < toMin(h.close)) return { open: true, text: `${h.close}에 닫아요` };
  }
  for (let k = 0; k < 8; k++) {
    const day = (now.day + k) % 7;
    const opens = hours.filter((x) => x.days.includes(day) && !(k === 0 && now.min >= toMin(x.open))).map((x) => x.open).sort();
    if (!opens.length) continue;
    if (opens[0] === '00:00') return { open: false, text: k === 1 ? '오늘 자정에 열어요' : `${DAY[(day + 6) % 7]}요일 밤 자정에 열어요` };
    return { open: false, text: `${k === 0 ? '오늘' : k === 1 ? '내일' : `${DAY[day]}요일`} ${opens[0]}에 열어요` };
  }
  return { open: false, text: '여는 날을 확인하지 못했어요' };
}

/** [월~목 09:00–22:00] 처럼 표로 보여 줄 줄. label 이 있으면 요일 대신 쓴다 */
export const hoursRows = (hours: Hours[]) => hours.map((h) => {
  const ds = [...h.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)); // 월요일부터
  const run = ds.length > 2 && ds.every((d, i) => !i || (ds[i - 1] + 1) % 7 === d);
  const days = h.label ?? (run ? `${DAY[ds[0]]}~${DAY[ds.at(-1)!]}` : ds.map((d) => DAY[d]).join('·'));
  return { days, time: overnight(h) ? `${h.open}–다음 날 ${h.close}` : `${h.open}–${h.close}` };
});
