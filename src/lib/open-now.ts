// 운영 시간으로 '지금 열었나'를 계산한다. 기기 시간대와 상관없이 한국 시간으로 본다.
import type { Hours } from './data';

const DAY = ['일', '월', '화', '수', '목', '금', '토'];
const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

/** 지금 한국 시각의 요일(0=일)과 하루 중 분 */
export function seoulNow(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), min: Number(p.hour) * 60 + Number(p.minute) };
}

/** 열려 있으면 닫는 시각, 닫혀 있으면 다음에 여는 때를 문장으로 돌려준다 */
export function openStatus(hours: Hours[], now = seoulNow()): { open: boolean; text: string } {
  const today = hours.find((h) => h.days.includes(now.day));
  if (today && now.min >= toMin(today.open) && now.min < toMin(today.close)) return { open: true, text: `${today.close}에 닫아요` };
  for (let k = 0; k < 8; k++) {
    const day = (now.day + k) % 7;
    const h = hours.find((x) => x.days.includes(day));
    if (!h || (k === 0 && now.min >= toMin(h.open))) continue;
    return { open: false, text: `${k === 0 ? '오늘' : k === 1 ? '내일' : `${DAY[day]}요일`} ${h.open}에 열어요` };
  }
  return { open: false, text: '여는 날을 확인하지 못했어요' };
}

/** [월~목 09:00–22:00] 처럼 표로 보여 줄 줄 */
export const hoursRows = (hours: Hours[]) => hours.map((h) => {
  const ds = [...h.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)); // 월요일부터
  const run = ds.length > 2 && ds.every((d, i) => !i || (ds[i - 1] + 1) % 7 === d);
  return { days: run ? `${DAY[ds[0]]}~${DAY[ds.at(-1)!]}` : ds.map((d) => DAY[d]).join('·'), time: `${h.open}–${h.close}` };
});
