// 접수 시간대(오전·오후처럼 나뉜 Hours)로 '지금 접수할 수 있나'를 계산한다. 한국 시각.
// 같은 날 앞 시간대가 끝나고 뒤 시간대가 남아 있으면 점심·쉬는 시간으로 본다.
import type { Hours } from './data';
import { seoulNow } from './open-now';

const DAY = ['일', '월', '화', '수', '목', '금', '토'];
const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

export type CareState = 'open' | 'closing' | 'break' | 'closed';
export function careStatus(sessions: Hours[], now = seoulNow()): { state: CareState; title: string; text: string } {
  const today = sessions.filter((s) => s.days.includes(now.day)).sort((a, b) => toMin(a.open) - toMin(b.open));
  const cur = today.find((s) => now.min >= toMin(s.open) && now.min < toMin(s.close));
  if (cur) {
    const left = toMin(cur.close) - now.min;
    return left <= 30
      ? { state: 'closing', title: `${left}분 뒤 접수 마감`, text: `${cur.close}까지 받아요` }
      : { state: 'open', title: '지금 접수할 수 있어요', text: `${cur.close}까지 받아요` };
  }
  const later = today.find((s) => toMin(s.open) > now.min);
  if (later && today.some((s) => toMin(s.close) <= now.min)) return { state: 'break', title: '쉬는 시간이에요', text: `${later.open}에 다시 받아요` };
  for (let k = 0; k < 8; k++) {
    const day = (now.day + k) % 7;
    const first = sessions.filter((s) => s.days.includes(day) && !(k === 0 && toMin(s.open) <= now.min)).map((s) => s.open).sort()[0];
    if (first) return { state: 'closed', title: '지금은 접수하지 않아요', text: `${k === 0 ? '오늘' : k === 1 ? '내일' : `${DAY[day]}요일`} ${first}에 받아요` };
  }
  return { state: 'closed', title: '접수 시간을 확인하지 못했어요', text: '' };
}
