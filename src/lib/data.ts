// 장소·코스 데이터를 읽는 한 곳. 빌드할 때(서버에서) 실행된다.
// Supabase 환경 변수가 있으면 공개 뷰(public_places, public_course_stops)에서 읽고,
// 없으면 시안용 샘플(src/data/sample-places.json)을 쓴다. docs/AUTH.md, docs/DATA.md
import sample from '../data/sample-places.json';
import type { CategoryId } from '../data/categories';

/** 음식을 파는 장소(맛, 디저트 가게 같은 쉼)에 붙는 정보. 사람이 확인해 적은 값이며 자동으로 갱신되지 않는다. docs/DATA.md */
export interface MenuItem { name: string; price: number | null; good: number; bad: number; note?: string; share?: boolean } // share: 여럿이 나눠 먹는 요리
export interface MapRating { label: string; score: number | null; count: number | null; none?: boolean; url: string } // 5점 만점, 모르면 null. none: 그 지도가 별점을 보여 주지 않음
export interface Food {
  checked: string;                                  // 확인한 날 YYYY-MM-DD
  phone?: string;
  ratings: MapRating[];
  booking: { label: string; status: 'yes' | 'listed' | 'no' | 'unknown'; note?: string; url?: string }[]; // listed: 앱에 있지만 앱 예약은 안 됨
  awards: { kind: 'blueribbon' | 'michelin'; count?: number; label: string; note: string }[];             // 없으면 빈 배열
  unit: string;                                     // 세는 말(개, 인분)
  menu: MenuItem[];
  basis: string;                                    // 집계 근거
}

/** '잠' 장소에만 붙는 정보. 맛과 같이 사람이 확인해 적는다. 근거를 찾지 못한 항목은 facts 에 넣지 않는다. */
export interface Stay {
  checked: string; phone?: string;
  stars: number | null; starsNote?: string;         // 성급(1~5)
  awards: { label: string; note: string }[];        // 미쉐린 키 등. 없으면 빈 배열
  ratings: MapRating[];
  price?: { text: string; note: string };           // 조회한 날짜·조건을 note 에 적는다
  checkIn: string; checkOut: string;
  links: { label: string; url: string }[];
  facts: { label: string; value: string; note?: string }[];
  reviews: { label: string; good: number; bad: number; note?: string }[];
  basis: string;
}

/** '길' 장소에만 붙는 정보. 경로 좌표는 public/geo/walks/ 의 GeoJSON 에 따로 둔다(OpenStreetMap, ODbL). */
export interface WalkStop { name: string; short?: string; at: number; lng: number; lat: number; note?: string; place?: string } // place: 이 지점이 HERE 장소면 그 id // at: 시작점에서 걸은 거리(m)
export interface Walk {
  checked: string; geo: string;                     // 경로 파일 주소
  length: number;                                   // 편도 m
  pace: number; paceNote: string;                   // 1분에 걷는 거리(m)와 그 근거
  level: { text: string; note: string };
  stops: WalkStop[];                                // 걷는 순서대로
  amenities: { kind: 'toilet' | 'water'; name: string; lng: number; lat: number }[];
  profile: [number, number][];                      // [시작점에서 m, 해발 m]
  facts: { label: string; value: string; note?: string }[];
  basis: string;
}

/** '책' 장소(서점·도서관·북카페)에 붙는 정보. 목적별 판단은 근거를 why 에 적는다. */
export interface Hours { days: number[]; open: string; close: string; label?: string }   // days: 0=일 … 6=토, 시각은 'HH:MM'
export interface Read {
  checked: string;
  kind: 'library' | 'bookstore' | 'bookcafe'; kindLabel: string;
  phone?: string;
  hours: Hours[]; closed: string; closedNote?: string;
  ratings: MapRating[];
  fits: { purpose: 'read' | 'work' | 'browse' | 'kids' | 'meet'; label: string; mark: 'good' | 'some' | 'no' | 'unknown'; why: string }[];
  facts: { label: string; value: string; note?: string }[];
  programs: { title: string; note?: string }[];   // 확인한 달의 것만
  links: { label: string; url: string }[];
  basis: string;
}

/** '멋' 장소(갤러리·편집숍·건축)에 붙는 정보. 전시는 기간만 적으면 진행 중·곧 시작·지난 전시가 날짜로 나뉜다. */
export interface Exhibit { title: string; hall: string; start: string; end: string; price: string; url: string; note?: string } // 날짜 YYYY-MM-DD
export interface Style {
  checked: string;
  kind: 'gallery' | 'shop' | 'space'; kindLabel: string;
  notice?: string;                                  // 공사·임시 휴관처럼 먼저 알아야 할 것
  phone?: string;
  hours: Hours[]; closed: string; closedNote?: string;
  admission: { text: string; note: string };
  ratings: MapRating[];
  exhibits: Exhibit[];
  facts: { label: string; value: string; note?: string }[];
  links: { label: string; url: string }[];
  basis: string;
}

/** '흥' 장소(공연·축제·놀거리·볼거리)에 붙는 정보. 시간표를 적으면 다음 회차와 쉬는 철이 한국 시각으로 계산된다. */
export interface Play {
  checked: string;
  kind: 'show' | 'event' | 'activity' | 'venue'; kindLabel: string;
  phone?: string;
  showtime: import('./showtime').Showtime;
  seasonNote: string;
  cost: { text: string; note?: string };
  ratings: MapRating[];
  facts: { label: string; value: string; note?: string }[];
  nearby: { name: string; why: string; place?: string }[];   // place: 이 사이트의 장소 id
  links: { label: string; url: string }[];
  basis: string;
}

/** '삶' 장소(시장·생활 편의·공공시설·공방)에 붙는 정보. 구역마다 운영 시간이 다를 수 있고, 살 것마다 갈 구역을 이어 둔다. */
export interface LifeSection { id: string; name: string; where: string; hours: Hours[]; closed: string; pay: string; phone?: string; tips: string[] }
export interface Life {
  checked: string;
  kind: 'market' | 'service' | 'public' | 'class'; kindLabel: string;
  sections: LifeSection[];
  items: { name: string; section: string; note?: string }[];   // section: LifeSection.id
  ratings: MapRating[];
  facts: { label: string; value: string; note?: string; place?: string }[];
  links: { label: string; url: string }[];
  basis: string;
}

/** '몸' 장소(병원·약국·보건소·운동 시설)에 붙는 정보. 공식 안내만 쓴다. 접수 시간은 오전·오후처럼 나눠 적으면 점심·마감이 계산된다. */
export interface CareService { name: string; where: string; hours: Hours[]; booking: string; who: string; cost: string; bring: string[]; phone?: string; note?: string; url: string }
export interface Care {
  checked: string;
  kind: 'clinic' | 'pharmacy' | 'public' | 'fitness'; kindLabel: string;
  caution: string;
  phone: string;
  hours: Hours[]; closed: string;
  services: CareService[];
  ratings: MapRating[];
  facts: { label: string; value: string; note?: string; url?: string }[];
  links: { label: string; url: string }[];
  basis: string;
}

export interface Place {
  id: string; title: string; body?: string | null;
  primary: CategoryId; secondary: CategoryId[]; tags: string[];
  lng: number; lat: number; sido: string; sgg: string;
  photos?: string[];
  thumb?: string;          // 빌드 때 만든 썸네일 주소(사진이 있을 때)
  author: string;          // 표시 이름(이메일 아님)
  date: string;            // 다녀온 날 YYYY-MM-DD
  course?: string; order?: number;
  courseAt?: [number, number];   // 코스 선에서 쓸 지점 [lng, lat]. 길처럼 위치가 넓은 곳은 출발점을 적는다. 없으면 lng/lat
  food?: Food; stay?: Stay; walk?: Walk; read?: Read; style?: Style; play?: Play; life?: Life; care?: Care;
}
export interface Course { id: string; title: string; author: string; date: string }
export interface Dataset { places: Place[]; courses: Course[]; source: 'supabase' | 'sample' }

const env = (k: string) => (import.meta.env[k] as string | undefined) ?? process.env[k];

let cache: Promise<Dataset> | null = null;

export function getData(): Promise<Dataset> {
  cache ??= load();
  return cache;
}

async function load(): Promise<Dataset> {
  const url = env('PUBLIC_SUPABASE_URL');
  const key = env('PUBLIC_SUPABASE_ANON_KEY');
  if (url && key) {
    try { return await fromSupabase(url, key); }
    catch (e) { console.warn('[here] Supabase에서 읽지 못해 샘플 데이터를 씁니다:', (e as Error).message); }
  }
  return { places: sample.places as Place[], courses: sample.courses as Course[], source: 'sample' };
}

async function fromSupabase(url: string, key: string): Promise<Dataset> {
  const { createClient } = await import('@supabase/supabase-js');
  const db = createClient(url, key, { auth: { persistSession: false } });
  const [p, c, s] = await Promise.all([
    db.from('public_places').select('*'),
    db.from('public_courses').select('*'),
    db.from('public_course_stops').select('*'),
  ]);
  for (const r of [p, c, s]) if (r.error) throw r.error;
  const stops = new Map<string, { course: string; order: number }>();
  for (const st of s.data!) stops.set(st.place_id, { course: st.course_id, order: st.position });
  const places: Place[] = p.data!.map((r: any) => ({
    id: r.id, title: r.title, body: r.body, primary: r.primary_cat, secondary: r.secondary ?? [], tags: r.tags ?? [],
    lng: r.lng, lat: r.lat, sido: r.sido ?? '', sgg: r.sgg ?? '', photos: r.photos ?? [],
    author: r.author_name ?? '', date: r.visited_on ?? '', ...stops.get(r.id),
  }));
  const courses: Course[] = c.data!.map((r: any) => ({ id: r.id, title: r.title, author: r.author_name ?? '', date: r.visited_on ?? '' }));
  return { places, courses, source: 'supabase' };
}

/** 지도·목록에서 쓰는 가벼운 형태(본문·맛·잠·길·책·멋·흥·삶·몸 정보 제외) */
export const slim = ({ body: _b, food: _f, stay: _s, walk: _w, read: _r, style: _st, play: _pl, life: _li, care: _ca, ...rest }: Place) => rest;
