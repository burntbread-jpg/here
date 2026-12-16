// '길' 장소의 경로 지도: 백지도 위에 공원과 큰길을 옅게 깔고, 걷는 길·지점·화장실을 그린다.
import * as maplibregl from 'maplibre-gl';
import { createBaseMap, loadRegions, prefersReducedMotion } from './base';
import { sliceRoute } from '../../lib/walk-pick';
import type { Walk } from '../../lib/data';

export async function initWalkMap(el: HTMLElement) {
  const { stops, amenities } = JSON.parse(el.dataset.walk!) as Pick<Walk, 'stops' | 'amenities'>;
  const ink = el.dataset.ink!, tint = el.dataset.tint!;
  const [regions, geo] = await Promise.all([loadRegions(), fetch(el.dataset.geo!).then((r) => r.json())]) as [Awaited<ReturnType<typeof loadRegions>>, GeoJSON.FeatureCollection];
  const route = (geo.features.find((f) => f.properties!.kind === 'route')!.geometry as GeoJSON.LineString).coordinates as [number, number][];
  const map = createBaseMap(el, regions, { padding: 20 });
  map.scrollZoom.disable(); // 페이지 스크롤을 가로채지 않게
  const bounds = new maplibregl.LngLatBounds();
  route.forEach((c) => bounds.extend(c));
  map.fitBounds(bounds, { padding: { top: 36, bottom: 36, left: 36, right: 116 }, duration: 0 });

  // 추천 구간은 지도보다 먼저 정해질 수 있어, 이미 고른 값이 있으면 그것으로 시작한다
  const picked = document.getElementById('walk-picker')?.dataset.range;
  let range: [number, number] = picked ? JSON.parse(picked) : [0, Infinity];
  const line = (c: [number, number][]): GeoJSON.Feature => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: c } });
  const marks: { at: number; el: HTMLElement }[] = [];
  const apply = () => {
    (map.getSource('picked') as maplibregl.GeoJSONSource | undefined)?.setData(line(sliceRoute(route, ...range)));
    for (const m of marks) m.el.classList.toggle('is-off', m.at < range[0] || m.at > range[1]);
  };
  document.addEventListener('walk-pick', (e) => { range = (e as CustomEvent<[number, number]>).detail; apply(); });

  map.on('load', () => {
    const of = (kind: string) => ['==', ['get', 'kind'], kind] as maplibregl.FilterSpecification;
    const round = { 'line-cap': 'round', 'line-join': 'round' } as const;
    map.addSource('walk', { type: 'geojson', data: geo, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> 기여자' });
    map.addSource('picked', { type: 'geojson', data: line(route) });
    map.addLayer({ id: 'park', type: 'fill', source: 'walk', filter: of('park'), paint: { 'fill-color': tint } });
    map.addLayer({ id: 'road', type: 'line', source: 'walk', filter: of('road'), layout: round, paint: { 'line-color': '#DAD8D0', 'line-width': 3 } });
    map.addLayer({ id: 'route', type: 'line', source: 'walk', filter: of('route'), layout: round, paint: { 'line-color': ink, 'line-width': 2, 'line-opacity': 0.4 } });
    map.addLayer({ id: 'picked', type: 'line', source: 'picked', layout: round, paint: { 'line-color': ink, 'line-width': 5 } });
    apply();
  });

  for (const a of amenities) {
    const d = document.createElement('span'); d.className = 'walk-wc'; d.textContent = a.kind === 'toilet' ? '화' : '물'; d.title = a.name;
    new maplibregl.Marker({ element: d }).setLngLat([a.lng, a.lat]).addTo(map);
  }
  stops.forEach((s, i) => {
    const d = document.createElement('span'); d.className = 'walk-stop'; d.style.setProperty('--ink', ink);
    const b = document.createElement('b'); b.textContent = String(i + 1);
    const t = document.createElement('span'); t.textContent = s.short ?? s.name;
    d.append(b, t);
    marks.push({ at: s.at, el: d });
    new maplibregl.Marker({ element: d, anchor: 'left', offset: [-12, 0] }).setLngLat([s.lng, s.lat]).addTo(map);
  });
  apply();
  // 화면 폭이 바뀌면 경로 전체가 다시 들어오게 맞춘다
  map.on('resize', () => map.fitBounds(bounds, { padding: { top: 36, bottom: 36, left: 36, right: 116 }, duration: prefersReducedMotion() ? 0 : 200 }));
}
