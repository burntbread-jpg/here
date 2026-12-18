# 데이터 흐름

```
[편집자] → /admin (서버 함수, Supabase Auth) → Supabase 테이블 places·courses·course_stops (RLS)
                                                        │ 공개 뷰 public_* (공개된 글만, 이메일 제외)
[빌드: Vercel] src/lib/data.ts  ←───────────────────────┘   (키가 없으면 src/data/sample-places.json)
      ├─ /places, /places/[분류]   목록 (정적)
      ├─ /place/[id]               장소 상세 (정적, 장소마다 한 장)
      └─ /data/places.json         지도용 가벼운 데이터 (본문 제외)
                                     ↑ 홈 지도(/), 코스 지도(/course)가 브라우저에서 읽음
```

## 주소

| 주소 | 내용 |
|---|---|
| `/` | 3D 홈(한지 바느질 지도) |
| `/map` | 지도(시·도 → 시·군·구 → 장소), `?sido=` 로 지역 바로 열기 |
| `/places` | 모든 곳 목록, 지역 거르기 |
| `/places/eat` … `/places/life` | 분류별 목록(주 분류 + 보조 분류 포함) |
| `/place/[id]` | 장소 상세: 분류, 지역·날짜·쓴 사람, 사진, 본문, 작은 지도, 속한 코스, 같은 시·군·구의 다른 곳 |
| `/course` | 코스 지도. `?c=코스ID`로 특정 코스를 열 수 있다. 선택된 코스의 번호를 누르면 장소 상세로 |
| `/admin` | 편집 입구(로그인, 내 장소 목록) |
| `/admin/places/new`, `/admin/places/[id]` | 장소 쓰기·고치기 |
| `/admin/members` | 계정 관리(관리자) |

## 사진

원본은 Supabase Storage, 방문자에게는 빌드 때 만든 사본(썸네일 320, 상세 1600)이 나간다. 자세한 내용은 docs/OPERATIONS.md §1.

## 장소 필드

`src/lib/data.ts`의 `Place`. 음식을 파는 장소(맛, 디저트 가게 같은 쉼)는 `food`(평점·예약 앱·인증·메뉴별 리뷰 집계)를 더 가진다. 사람이 확인해 적고, 모르는 값은 `null`/`unknown`으로 둔다. 메뉴 추천 규칙은 `src/lib/menu-pick.ts`. '잠' 장소는 `stay`(성급·평점·요금·체크인·시설·항목별 리뷰)를 가진다. '길' 장소는 `walk`(거리·지점·화장실·높낮이·안내)를 가지고, 경로 좌표는 `public/geo/walks/`에 둔다(OpenStreetMap에서 뽑은 자료라 화면에 출처를 꼭 표시한다). 시간별 구간 추천은 `src/lib/walk-pick.ts`. '책' 장소는 `read`(종류·운영 시간·평점·목적별 판단·이용 안내·프로그램)를 가진다. '지금 열었나'는 한국 시간으로 `src/lib/open-now.ts`가 계산하며 공휴일은 반영하지 않는다. '멋' 장소는 `style`(종류·운영 시간·입장·평점·전시 목록·안내)을 가진다. 전시는 시작일과 끝일만 적으면 `src/lib/exhibit.ts`가 한국 날짜로 진행 중·곧 시작·지난 전시를 나눈다. 새 전시를 넣는 일은 사람이 한다. '흥' 장소는 `play`(종류·시간표·하는 철·비용·평점·안내·함께 둘러볼 곳)를 가진다. 시간표(`showtime`)만 적으면 `src/lib/showtime.ts`가 한국 시각으로 다음 회차와 쉬는 철을 계산한다. '삶' 장소는 `life`(종류·구역별 운영 시간과 결제·살 것과 갈 구역·평점·안내)를 가진다. 운영 시간의 `close`가 `open`보다 이르면 자정을 넘겨 다음 날 닫는 것으로 계산한다. '몸' 장소는 `care`(종류·운영 시간·목적별 접수 시간·대상·비용·준비물·예약·안내)를 가진다. 공식 안내로 확인한 값만 넣는다. 접수 시간을 오전·오후로 나눠 적으면 `src/lib/care-now.ts`가 점심시간과 접수 마감을 계산한다. `food`, `stay`, `walk`, `read`, `style`, `play`, `life`, `care`는 아직 DB 열과 편집 화면에 없다. DB 열 이름과의 대응: `primary_cat → primary`, `visited_on → date`, `author_name → author`, 코스는 `course_stops`에서 `course`, `order`로 붙는다.
