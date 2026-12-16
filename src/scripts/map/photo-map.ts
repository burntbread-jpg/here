// 홈 지도 — 백지도 위에 사진을 올린다(시안 H, 2026-12-16 확정).
// 가까운 장소는 사진을 옆으로 겹쳐 펼친 묶음 하나로 합친다. 묶음·시·도를 누르면 가까이, 사진 한 장을 누르면 그 장소로.
import * as maplibregl from 'maplibre-gl';
import Supercluster from 'supercluster';
import { createBaseMap, loadRegions, prefersReducedMotion } from './base';
import { PLACES, COURSES, thumbStyle, loadData, type Place } from './places';

// 처음 보이는 범위: 본토와 제주. 울릉도·독도·백령도는 지도를 끌면 나온다
const HOME_BOUNDS: [[number, number], [number, number]] = [[125.9, 33.1], [129.65, 38.65]];
const SIDO_CLICK_MAX = 7.6; // 이보다 멀리서 볼 때만 시·도를 눌러 들어간다
const fanSize = (n: number) => (n >= 100 ? 5 : n >= 30 ? 4 : n >= 10 ? 3 : 2);

/** 시·도에서 가장 큰 땅덩이의 범위(먼 섬까지 담느라 멀어지지 않게) */
function mainlandBounds(g: GeoJSON.Geometry) {
  const polys = g.type === 'MultiPolygon' ? g.coordinates : g.type === 'Polygon' ? [g.coordinates] : [];
  let best: maplibregl.LngLatBounds | null = null, size = -1;
  for (const poly of polys) {
    const b = new maplibregl.LngLatBounds();
    for (const c of poly[0]) b.extend(c as [number, number]);
    const s = (b.getEast() - b.getWest()) * (b.getNorth() - b.getSouth());
    if (s > size) { size = s; best = b; }
  }
  return best;
}

export async function initPhotoMap(container: HTMLElement) {
  const [regions] = await Promise.all([loadRegions(), loadData()]);
  const isMobile = matchMedia('(max-width: 767.98px)').matches;
  const padding = isMobile ? { top: 84, bottom: 20, left: 16, right: 16 } : { top: 84, bottom: 28, left: 24, right: 48 };
  const ms = (n: number) => (prefersReducedMotion() ? 0 : n);
  const map = createBaseMap(container, regions, { padding });

  let touched = false;
  const fitAll = (duration = ms(700)) => { touched = false; map.fitBounds(HOME_BOUNDS, { padding, duration }); };
  fitAll(0);
  map.on('movestart', (e) => { if ((e as { originalEvent?: Event }).originalEvent) touched = true; });
  map.on('resize', () => { if (!touched) fitAll(0); });

  const byId = new Map(PLACES.map((p) => [p.id, p]));
  const index = new Supercluster<{ id: string }>({ radius: isMobile ? 36 : 48, maxZoom: 14 });
  index.load(PLACES.map((p) => ({ type: 'Feature', properties: { id: p.id }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } })));

  const card = (p: Place) => `<span class="pm-card">${p.thumb
    ? `<img src="${p.thumb}" alt="" decoding="async" draggable="false" />`
    : `<span class="pm-fill" style="${thumbStyle(p).replace(/\s+/g, ' ')}"></span>`}</span>`;
  // 사진이 있는 장소를 먼저 보여 준다
  const pick = (items: Place[], n: number) => [...items].sort((a, b) => Number(!!b.thumb) - Number(!!a.thumb)).slice(0, n);

  const markers: maplibregl.Marker[] = [];
  function render() {
    markers.splice(0).forEach((m) => m.remove());
    const b = map.getBounds();
    const found = index.getClusters([b.getWest() - 0.5, b.getSouth() - 0.5, b.getEast() + 0.5, b.getNorth() + 0.5], Math.floor(map.getZoom()))
      .sort((x, y) => ((x.properties as any).point_count ?? 1) - ((y.properties as any).point_count ?? 1)); // 큰 묶음이 맨 앞에 오게
    for (const c of found) {
      const props = c.properties as any;
      const at = c.geometry.coordinates as [number, number];
      let el: HTMLElement;
      if (props.cluster) {
        const n = props.point_count as number;
        const items = index.getLeaves(props.cluster_id, Infinity).map((l) => byId.get((l.properties as any).id)!);
        el = document.createElement('button');
        (el as HTMLButtonElement).type = 'button';
        el.setAttribute('aria-label', `${n}곳, 가까이 보기`);
        el.innerHTML = `<span class="pm-fan">${pick(items, Math.min(n, fanSize(n))).map(card).join('')}</span><span class="pm-pin"></span><span class="pm-n num">${n}</span>`;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          touched = true;
          map.easeTo({ center: at, zoom: Math.min(index.getClusterExpansionZoom(props.cluster_id) + 0.5, 15.6), duration: ms(600) });
        });
      } else {
        const p = byId.get(props.id)!;
        el = document.createElement('a');
        (el as HTMLAnchorElement).href = `/place/${p.id}`;
        el.setAttribute('aria-label', p.title);
        el.innerHTML = `<span class="pm-fan">${card(p)}</span><span class="pm-pin"></span>`;
        el.addEventListener('click', (e) => e.stopPropagation());
      }
      el.classList.add('pm');
      markers.push(new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, 4] }).setLngLat(at).addTo(map));
    }
  }

  map.on('load', () => {
    // 코스: 작성자가 등록한 코스만 가는 선으로 잇는다
    map.addSource('courses', { type: 'geojson', data: { type: 'FeatureCollection', features: COURSES.flatMap((c) => {
      const ps = PLACES.filter((p) => p.course === c.id).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      return ps.length < 2 ? [] : [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: ps.map((p) => [p.lng, p.lat]) } }];
    }) } });
    map.addLayer({ id: 'courses', type: 'line', source: 'courses', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#4A4D45', 'line-width': 1.2, 'line-opacity': 0.6 } });
    render();
  });
  map.on('moveend', render);

  // 시·도를 누르면 그 지역으로 다가간다
  map.on('click', 'land', (e) => {
    if (map.getZoom() > SIDO_CLICK_MAX) return;
    const cd = e.features?.[0]?.properties?.sidocd;
    const f = regions.sido.features.find((x) => x.properties?.sidocd === cd);
    const b = f && mainlandBounds(f.geometry);
    if (b) { touched = true; map.fitBounds(b, { padding, duration: ms(700) }); }
  });
  map.on('mousemove', 'land', () => { map.getCanvas().style.cursor = map.getZoom() > SIDO_CLICK_MAX ? '' : 'pointer'; });
  map.on('mouseleave', 'land', () => { map.getCanvas().style.cursor = ''; });

  return { zoomIn: () => { touched = true; map.zoomIn(); }, zoomOut: () => { touched = true; map.zoomOut(); }, fitAll: () => fitAll() };
}
