import { useEffect, useRef, useState } from 'react';
import type { Pokoj, Punkt, Rzut } from '../db/schema';
import { pokojMebla, pudelkoMebla } from '../lib/meble';
import { fmtPl } from '../lib/num';
import { krawedziePokoju, otworyPokoju, podzielTrojkaty, srodek, wejscie, wysokoscSufitu, zalamaniaSufitu, zaWysokie } from '../lib/pokoj3d';
import { ustawModel, wczytajModele } from './modeleMebli';

type Tryb = 'obroc' | 'gora' | 'wejscie';
interface Etykieta { x: number; y: number; z: number; tekst: string }

/**
 * Jeden pokój w 3D (makieta „Podgląd 3D pokoju”, zaakceptowana 05.12): posadzka, ściany z oknami i drzwiami,
 * sufit ze skosem poddasza, meble (modele), wysokości. Ściany od strony kamery są chowane, żeby było widać wnętrze.
 */
export function Pokoj3D({ rz, pok }: { rz: Rzut; pok: Pokoj }) {
  const ref = useRef<HTMLDivElement>(null);
  const etyk = useRef<(HTMLSpanElement | null)[]>([]);
  const stan = useRef<{ yaw: number; pitch: number; dist: number; tryb: Tryb; render?: () => void; dispose?: () => void }>({ yaw: 0.7, pitch: 0.75, dist: 8, tryb: 'obroc' });
  const [tryb, setTryb] = useState<Tryb>('obroc');
  const [etykiety, setEtykiety] = useState<Etykieta[]>([]);
  const [blad, setBlad] = useState('');
  const drzwi = wejscie(pok, rz);
  const klucz = JSON.stringify([pok, rz.sciany, rz.otwory, rz.meble, rz.wysokosc, rz.kolankowa, rz.kat, rz.kalenica]);

  useEffect(() => {
    let anulowano = false;
    (async () => {
      const THREE = await import('three');
      const meble = (rz.meble ?? []).filter((m) => pokojMebla(m, rz)?.id === pok.id);
      const modele = meble.length ? await wczytajModele(THREE, meble.map((m) => m.rodzaj)) : new Map();
      if (anulowano || !ref.current) return;
      const host = ref.current;
      const css = getComputedStyle(document.documentElement);
      const kol = (v: string) => new THREE.Color(css.getPropertyValue(v).trim() || '#888888');
      const ciemny = document.documentElement.dataset.theme === 'dark';
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setBlad('Ten komputer nie obsługuje widoku 3D (WebGL).'); return; }
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      host.prepend(renderer.domElement);
      const scene = new THREE.Scene();
      const cam = new THREE.PerspectiveCamera(38, 1, 0.05, 200);
      scene.add(new THREE.AmbientLight(0xffffff, ciemny ? 1.7 : 2.2));
      const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(4, 8, 6); scene.add(sun);

      const h = wysokoscSufitu(rz), c = srodek(pok);
      const V = (p: Punkt, y: number) => new THREE.Vector3(p.x - c.x, y, p.y - c.y);
      const xs = pok.punkty.map((q) => q.x), ys = pok.punkty.map((q) => q.y);
      const rozmiar = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 2);
      const sciana = kol('--wall-edge'), szary = kol('--text-2'), bursztyn = kol('--amber'), czerwony = kol('--err');
      const linia = (pts: InstanceType<typeof THREE.Vector3>[], color: InstanceType<typeof THREE.Color>, opacity = 1, przer = false) => {
        const g = new THREE.BufferGeometry().setFromPoints(pts);
        const m = przer ? new THREE.LineDashedMaterial({ color, dashSize: 0.12, gapSize: 0.09, transparent: true, opacity }) : new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity });
        const l = new THREE.Line(g, m); if (przer) l.computeLineDistances(); return l;
      };

      // posadzka (kształt pokoju) i siatka co 50 cm w obrysie
      const ksztalt = new THREE.Shape(pok.punkty.map((q) => new THREE.Vector2(q.x - c.x, q.y - c.y)));
      const pod = new THREE.Mesh(new THREE.ShapeGeometry(ksztalt), new THREE.MeshLambertMaterial({ color: ciemny ? 0x0e1522 : 0xe2e8f0, side: THREE.DoubleSide }));
      pod.rotation.x = Math.PI / 2; scene.add(pod);
      for (const [a, b] of krawedziePokoju(pok)) scene.add(linia([V(a, 0.002), V(b, 0.002)], szary, 0.5));
      for (let x = Math.ceil(Math.min(...xs) * 2) / 2; x < Math.max(...xs); x += 0.5) for (const [p, q] of odcinkiProstej(pok.punkty, 'x', x)) scene.add(linia([V({ x, y: p }, 0.003), V({ x, y: q }, 0.003)], sciana, 0.08));
      for (let y = Math.ceil(Math.min(...ys) * 2) / 2; y < Math.max(...ys); y += 0.5) for (const [p, q] of odcinkiProstej(pok.punkty, 'y', y)) scene.add(linia([V({ x: p, y }, 0.003), V({ x: q, y }, 0.003)], sciana, 0.08));

      // ściany: pas od posadzki do sufitu (na poddaszu górna krawędź idzie po skosie), okna i drzwi
      const otwory = otworyPokoju(pok, rz);
      const sciany: { g: InstanceType<typeof THREE.Group>; mid: Punkt; n: Punkt }[] = [];
      krawedziePokoju(pok).forEach(([a, b], i) => {
        const l = Math.hypot(b.x - a.x, b.y - a.y); if (l < 0.02) return;
        const g = new THREE.Group();
        const kroki = Math.max(1, Math.ceil(l / 0.05)), pts: Punkt[] = [];
        for (let k = 0; k <= kroki; k++) pts.push({ x: a.x + ((b.x - a.x) * k) / kroki, y: a.y + ((b.y - a.y) * k) / kroki });
        const poz: number[] = [], idx: number[] = [];
        pts.forEach((q, k) => { const d = V(q, 0), t = V(q, h(q)); poz.push(d.x, d.y, d.z, t.x, t.y, t.z); if (k) idx.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k - 1, 2 * k + 1, 2 * k); });
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3)); geo.setIndex(idx);
        g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: sciana, transparent: true, opacity: ciemny ? 0.07 : 0.12, side: THREE.DoubleSide, depthWrite: false })));
        g.add(linia(pts.map((q) => V(q, h(q))), sciana));
        g.add(linia([V(a, 0), V(a, h(a))], sciana)); g.add(linia([V(b, 0), V(b, h(b))], sciana));
        // normalna do wnętrza pokoju
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        let n = { x: -(b.y - a.y) / l, y: (b.x - a.x) / l };
        if (!punktW({ x: mid.x + n.x * 0.05, y: mid.y + n.y * 0.05 }, pok.punkty)) n = { x: -n.x, y: -n.y };
        for (const o of otwory.filter((x) => x.krawedz === i)) {
          const u = (s: number) => ({ x: a.x + ((b.x - a.x) * s) / l + n.x * 0.01, y: a.y + ((b.y - a.y) * s) / l + n.y * 0.01 });
          const p0 = u(Math.max(0, o.s - o.szer / 2)), p1 = u(Math.min(l, o.s + o.szer / 2));
          const gora = Math.min(o.d + o.h, Math.min(h(p0), h(p1)) - 0.03); if (gora - o.d < 0.2) continue;
          const rama = [V(p0, o.d), V(p1, o.d), V(p1, gora), V(p0, gora), V(p0, o.d)];
          if (o.typ === 'okno') {
            const s = new THREE.BufferGeometry().setFromPoints([V(p0, o.d), V(p1, o.d), V(p1, gora), V(p0, o.d), V(p1, gora), V(p0, gora)]);
            g.add(new THREE.Mesh(s, new THREE.MeshBasicMaterial({ color: sciana, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })));
            const sr = u(o.s); g.add(linia([V(sr, o.d), V(sr, gora)], sciana));
          }
          g.add(linia(rama, o.typ === 'okno' ? sciana : szary));
        }
        scene.add(g); sciany.push({ g, mid, n });
      });

      // sufit poddasza: skos (przezroczysty), załamania linią przerywaną
      const lbl: Etykieta[] = [];
      if (rz.kondygnacja === 'poddasze') {
        const kontur = pok.punkty.map((q) => new THREE.Vector2(q.x, q.y));
        const tri = THREE.ShapeUtils.triangulateShape(kontur, []).map(([i, j, k]) => [pok.punkty[i], pok.punkty[j], pok.punkty[k]] as [Punkt, Punkt, Punkt]);
        const poz: number[] = [];
        for (const t of podzielTrojkaty(tri, 0.15)) for (const q of t) { const v = V(q, h(q)); poz.push(v.x, v.y, v.z); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3));
        scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: szary, transparent: true, opacity: ciemny ? 0.07 : 0.1, side: THREE.DoubleSide, depthWrite: false })));
        for (const [p, q] of zalamaniaSufitu(pok, rz)) scene.add(linia([V(p, rz.wysokosc), V(q, rz.wysokosc)], szary, 0.8, true));
      }
      // wysokości: najniżej przy ścianie (narożnik) i najwyżej (płaski sufit)
      const hs = pok.punkty.map(h), iMin = hs.indexOf(Math.min(...hs));
      const miara = (q: Punkt, y: number) => { scene.add(linia([V(q, 0), V(q, y)], bursztyn)); const v = V(q, y / 2); lbl.push({ x: v.x, y: v.y, z: v.z, tekst: `${fmtPl(y, 2)} m` }); };
      const naj = pok.punkty[iMin];
      miara({ x: naj.x + (c.x - naj.x) * 0.04, y: naj.y + (c.y - naj.y) * 0.04 }, hs[iMin]);
      if (hs[iMin] < rz.wysokosc - 0.01) {
        // płaski sufit: koniec linii załamania najdalej od narożnika z najniższą ścianą (etykiety się nie nakładają)
        const z = zalamaniaSufitu(pok, rz).flat();
        const q = z.length ? z.reduce((a, b) => (Math.hypot(b.x - naj.x, b.y - naj.y) > Math.hypot(a.x - naj.x, a.y - naj.y) ? b : a)) : c;
        miara({ x: q.x + (c.x - q.x) * 0.15, y: q.y + (c.y - q.y) * 0.15 }, h(q));
      }

      // meble: modele (Kenney, CC0); za wysokie pod skosem – czerwona ramka
      const zle = zaWysokie(pok, rz);
      for (const m of meble) {
        const w = modele.get(m.rodzaj);
        if (w) scene.add(ustawModel(THREE, w, m, m.x - c.x, m.y - c.y));
        const b = pudelkoMebla(m);
        if (!w || zle.has(m.id)) {
          const box = new THREE.BoxGeometry(b.x1 - b.x0, m.wys, b.y1 - b.y0);
          const e = new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: zle.has(m.id) ? czerwony : kol('--meble') }));
          e.position.set((b.x0 + b.x1) / 2 - c.x, m.wys / 2, (b.y0 + b.y1) / 2 - c.y); scene.add(e);
        }
      }

      const st = stan.current;
      st.dist = rozmiar * 1.9 + 1.5;
      const wektor = new THREE.Vector3();
      const render = () => {
        const W = host.clientWidth, H = host.clientHeight; if (!W || !H) return;
        renderer.setSize(W, H, false); renderer.domElement.style.width = `${W}px`; renderer.domElement.style.height = `${H}px`;
        cam.aspect = W / H;
        if (st.tryb === 'wejscie' && drzwi) {
          const p = { x: drzwi.punkt.x - drzwi.doSrodka.x * 0.35, y: drzwi.punkt.y - drzwi.doSrodka.y * 0.35 };
          cam.fov = 64; cam.position.copy(V(p, 1.6)); cam.lookAt(V(c, 0.9));
        } else {
          const pitch = st.tryb === 'gora' ? 1.52 : st.pitch;
          cam.fov = 38;
          cam.position.set(Math.sin(st.yaw) * Math.cos(pitch) * st.dist, 0.8 + Math.sin(pitch) * st.dist, Math.cos(st.yaw) * Math.cos(pitch) * st.dist);
          cam.lookAt(0, 0.8, 0);
        }
        cam.updateProjectionMatrix();
        // ściana między kamerą a wnętrzem – schowana
        for (const s of sciany) s.g.visible = st.tryb === 'gora' || (cam.position.x - (s.mid.x - c.x)) * s.n.x + (cam.position.z - (s.mid.y - c.y)) * s.n.y > 0.05;
        renderer.render(scene, cam);
        lbl.forEach((e, i) => {
          const el = etyk.current[i]; if (!el) return;
          wektor.set(e.x, e.y, e.z).project(cam);
          const sx = ((wektor.x + 1) / 2) * W + 8, sy = ((1 - wektor.y) / 2) * H - 10;
          // poza widokiem (albo za kamerą) – bez etykiety
          el.style.display = wektor.z < 1 && sx > 8 && sx < W - 72 && sy > 8 && sy < H - 28 ? '' : 'none';
          el.style.transform = `translate(${sx}px, ${sy}px)`;
        });
      };
      setEtykiety(lbl);
      st.render = render; render();
      requestAnimationFrame(render); // etykiety po pierwszym wyrenderowaniu
      const ro = new ResizeObserver(render); ro.observe(host);
      st.dispose = () => { ro.disconnect(); renderer.dispose(); renderer.domElement.remove(); scene.traverse((o) => { if (o.userData.wspolny) return; const m = o as unknown as { geometry?: { dispose(): void } }; m.geometry?.dispose(); }); };
    })().catch((e) => setBlad(`Nie udało się pokazać 3D: ${String(e)}`));
    return () => { anulowano = true; stan.current.dispose?.(); stan.current.dispose = undefined; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [klucz]);

  useEffect(() => { stan.current.tryb = tryb; stan.current.render?.(); }, [tryb]);
  useEffect(() => { stan.current.render?.(); }, [etykiety]);

  const drag = useRef<[number, number, number, number] | null>(null);
  return (
    <div ref={ref} className="k3d p3d"
      onPointerDown={(e) => { if ((e.target as Element).closest('button')) return; drag.current = [e.clientX, e.clientY, stan.current.yaw, stan.current.pitch]; (e.currentTarget as Element).setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { const d = drag.current; if (!d) return; if (tryb !== 'obroc') setTryb('obroc'); stan.current.yaw = d[2] - (e.clientX - d[0]) * 0.006; stan.current.pitch = Math.max(0.12, Math.min(1.45, d[3] + (e.clientY - d[1]) * 0.005)); stan.current.render?.(); }}
      onPointerUp={() => { drag.current = null; }}
      onWheel={(e) => { stan.current.dist = Math.max(2, Math.min(40, stan.current.dist * Math.exp(e.deltaY * 0.001))); stan.current.render?.(); }}>
      {blad && <p className="field-error" style={{ padding: 16 }}>{blad}</p>}
      <div className="p3d-head">
        <h2>{pok.nazwa} · widok 3D</h2>
        <span>Z tych samych danych co rzut – zmiana na rzucie od razu tutaj</span>
      </div>
      {etykiety.map((e, i) => <span key={i} ref={(el) => { etyk.current[i] = el; }} className="p3d-miara">{e.tekst}</span>)}
      <div className="seg p3d-tryb" role="group" aria-label="Widok pokoju">
        {([['obroc', 'Obróć'], ['gora', 'Z góry'], ['wejscie', 'Z wejścia']] as [Tryb, string][]).map(([k, n]) => (
          <button key={k} type="button" aria-pressed={tryb === k} disabled={k === 'wejscie' && !drzwi} title={k === 'wejscie' && !drzwi ? 'Pokój bez drzwi na rzucie' : undefined} onClick={() => setTryb(k)}>{n}</button>
        ))}
      </div>
    </div>
  );
}

function punktW(q: Punkt, p: Punkt[]): boolean {
  let w = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].y > q.y) !== (p[j].y > q.y) && q.x < ((p[j].x - p[i].x) * (q.y - p[i].y)) / (p[j].y - p[i].y) + p[i].x) w = !w;
  return w;
}

/** Odcinki prostej x = v (albo y = v) wewnątrz wielokąta – do siatki posadzki. */
function odcinkiProstej(p: Punkt[], os: 'x' | 'y', v: number): [number, number][] {
  const inna = os === 'x' ? 'y' : 'x', t: number[] = [];
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[j], b = p[i];
    if ((a[os] > v) !== (b[os] > v)) t.push(a[inna] + ((v - a[os]) / (b[os] - a[os])) * (b[inna] - a[inna]));
  }
  t.sort((x, y) => x - y);
  const w: [number, number][] = [];
  for (let i = 0; i + 1 < t.length; i += 2) w.push([t[i], t[i + 1]]);
  return w;
}
