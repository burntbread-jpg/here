// 홈 지도 — 백지도 위에 사진을 올린다(ELSEWHERE 의 지구본 사진 지도를 한국 평면 지도로 옮긴 것).
// 가까운 장소는 사진 묶음 하나로 합치고 장수를 적는다. 묶음을 누르면 가까이, 사진 한 장을 누르면 그 장소로.
import * as maplibregl from 'maplibre-gl';
import Supercluster from 'supercluster';
import { createBaseMap, loadRegions, prefersReducedMotion, KOREA_BOUNDS } from './base';
import { PLACES, thumbStyle, loadData, type Place } from './places';

export async function initPhotoMap(container: HTMLElement) {
  const [regions] = await Promise.all([loadRegions(), loadData()]);
  const isMobile = matchMedia('(max-width: 767.98px)').matches;
  const padding = isMobile ? { top: 70, bottom: 24, left: 16, right: 16 } : { top: 80, bottom: 40, left: 40, right: 40 };
  const map = createBaseMap(container, regions, { padding });

  const byId = new Map(PLACES.map((p) => [p.id, p]));
  const index = new Supercluster<{ id: string }>({ radius: isMobile ? 48 : 56, maxZoom: 15 });
  index.load(PLACES.map((p) => ({ type: 'Feature', properties: { id: p.id }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } })));

  const photo = (p: Place) => p.thumb
    ? `<img src="${p.thumb}" alt="" loading="lazy" decoding="async" draggable="false" />`
    : `<span class="pm-fill" style="${thumbStyle(p).replace(/\s+/g, ' ')}"></span>`;
  // 사진이 있는 장소를 앞에 세운다
  const pick = (items: Place[], n: number) => [...items].sort((a, b) => Number(!!b.thumb) - Number(!!a.thumb)).slice(0, n);

  const markers: maplibregl.Marker[] = [];
  function render() {
    markers.splice(0).forEach((m) => m.remove());
    const b = map.getBounds();
    const clusters = index.getClusters([b.getWest() - 0.5, b.getSouth() - 0.5, b.getEast() + 0.5, b.getNorth() + 0.5], Math.round(map.getZoom()));
    for (const c of clusters) {
      const props = c.properties as any;
      const at = c.geometry.coordinates as [number, number];
      let el: HTMLElement;
      if (props.cluster) {
        const leaves = index.getLeaves(props.cluster_id, Infinity).map((l) => byId.get((l.properties as any).id)!).filter(Boolean);
        const top = pick(leaves, 3);
        el = document.createElement('button');
        (el as HTMLButtonElement).type = 'button';
        el.className = 'pm pm-stack';
        el.setAttribute('aria-label', `${props.point_count}곳, 가까이 보기`);
        el.innerHTML = top.map((p, i) => `<span class="pm-card${i === 0 ? ' pm-front' : ''}" style="--i:${i}">${photo(p)}</span>`).reverse().join('')
          + `<span class="pm-n num">${props.point_count}</span><span class="pm-pin"></span>`;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          const z = Math.min(index.getClusterExpansionZoom(props.cluster_id), 15);
          map.easeTo({ center: at, zoom: z, duration: prefersReducedMotion() ? 0 : 600 });
        });
      } else {
        const p = byId.get(props.id)!;
        el = document.createElement('a');
        (el as HTMLAnchorElement).href = `/place/${p.id}`;
        el.className = 'pm';
        el.setAttribute('aria-label', p.title);
        el.innerHTML = `<span class="pm-card pm-front" style="--i:0">${photo(p)}</span><span class="pm-pin"></span>`;
      }
      markers.push(new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, 4] }).setLngLat(at).addTo(map));
    }
  }

  map.on('load', render);
  map.on('moveend', render);

  return {
    map,
    fitAll: () => map.fitBounds(KOREA_BOUNDS, { padding, duration: prefersReducedMotion() ? 0 : 700 }),
  };
}
