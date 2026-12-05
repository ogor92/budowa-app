import { useEffect, useRef, useState } from 'react';
import type { Mebel, Rzut } from '../db/schema';
import { pudelkoMebla } from '../lib/meble';
import { ustawModel, wczytajModele } from './modeleMebli';
import { droga, polozenie, type CzynnikiEl, type InstalacjaEl, type TrasaObwodu } from '../lib/instalacje';
import { dlugoscSciany, TYPY_SCIAN } from '../lib/rzut';
import { wysokoscSufitu } from '../lib/pokoj3d';
import { punktPrz, SREDNICA, zw, type InstalacjaWK, type Kanalizacja, type Woda } from '../lib/wodkan';

/** Cała kondygnacja w 3D: ściany prześwietlone (widać instalacje w środku), kable, rury wody i kanalizacji. */
export function Kondygnacja3D({ rz, el, trasy, wk, kan, woda, kon, czynniki, meble = [] }: {
  meble?: Mebel[]; rz: Rzut; el: InstalacjaEl | null; trasy: TrasaObwodu[]; wk: InstalacjaWK; kan: Kanalizacja | null; woda: Woda | null; kon: boolean; czynniki: CzynnikiEl;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const stan = useRef<{ yaw: number; pitch: number; dist: number; render?: () => void; dispose?: () => void }>({ yaw: 0.75, pitch: 0.62, dist: 20 });
  const [blad, setBlad] = useState('');
  // Trasy i rury są liczone przy każdym odświeżeniu rzutu – scenę budujemy od nowa tylko, gdy zmieniły się dane.
  const klucz = JSON.stringify([rz.id, rz.sciany, rz.wysokosc, rz.elektryka, rz.wodkan, !!el, !!kan, !!woda, kon, czynniki, meble]);

  useEffect(() => {
    let anulowano = false;
    (async () => {
      const THREE = await import('three');
      // modele mebli (GLB, małe pliki) – przed budową sceny; gdy brak modelu, mebel zostaje bryłą
      const modele = meble.length ? await wczytajModele(THREE, meble.map((m) => m.rodzaj)) : new Map();
      if (anulowano || !ref.current) return;
      const host = ref.current;
      const css = getComputedStyle(document.documentElement);
      const kol = (v: string) => { const m = /^var\((--[\w-]+)\)$/.exec(v); return new THREE.Color((m ? css.getPropertyValue(m[1]) : v).trim() || '#888888'); };
      const ciemny = document.documentElement.dataset.theme === 'dark';
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setBlad('Ten komputer nie obsługuje widoku 3D (WebGL).'); return; }
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      host.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      const cam = new THREE.PerspectiveCamera(38, 1, 0.1, 400);
      scene.add(new THREE.AmbientLight(0xffffff, ciemny ? 1.6 : 2.2));
      const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(6, 12, 8); scene.add(sun);
      const H = rz.wysokosc;
      // środek i rozmiar kondygnacji
      const xs = rz.sciany.flatMap((s) => [s.a.x, s.b.x]), ys = rz.sciany.flatMap((s) => [s.a.y, s.b.y]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rozmiar = Math.max(x1 - x0, y1 - y0, 4);
      const V = (p: { x: number; y: number }, h: number) => new THREE.Vector3(p.x - cx, h, p.y - cy);
      const g = new THREE.Group(); scene.add(g);

      // posadzka i siatka
      const fl = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.06, y1 - y0), new THREE.MeshLambertMaterial({ color: ciemny ? 0x0b1220 : 0xe2e8f0, transparent: true, opacity: 0.85, depthWrite: false }));
      fl.position.y = -0.03; g.add(fl);
      const siatka = new THREE.GridHelper(Math.ceil(rozmiar * 2), Math.ceil(rozmiar * 2), kol('var(--wall-edge)'), ciemny ? 0x16233a : 0xcbd5e1);
      siatka.position.y = -0.07; (siatka.material as InstanceType<typeof THREE.Material>).transparent = true; (siatka.material as InstanceType<typeof THREE.Material>).opacity = 0.35; g.add(siatka);

      // ściany: półprzezroczyste bryły + świecące krawędzie
      const krawedz = kol('var(--wall-edge)');
      // poddasze: górna krawędź ściany idzie po skosie dachu (jak w podglądzie pokoju); parter – prostopadłościan
      const hSufitu = wysokoscSufitu(rz);
      for (const s of rz.sciany) {
        const l = dlugoscSciany(s); if (l < 0.05) continue;
        const gr = TYPY_SCIAN[s.typ].grubosc;
        let geo: InstanceType<typeof THREE.BoxGeometry> | InstanceType<typeof THREE.ExtrudeGeometry>;
        if (rz.kondygnacja === 'poddasze') {
          // kształt w układzie ściany (x wzdłuż od środka, y w górę), wyciągnięty na grubość
          const kroki = Math.max(1, Math.ceil(l / 0.1)), pts = [new THREE.Vector2(-l / 2, 0), new THREE.Vector2(l / 2, 0)];
          for (let k = kroki; k >= 0; k--) { const t = k / kroki; pts.push(new THREE.Vector2(-l / 2 + l * t, hSufitu({ x: s.a.x + (s.b.x - s.a.x) * t, y: s.a.y + (s.b.y - s.a.y) * t }))); }
          geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: gr, bevelEnabled: false });
          geo.translate(0, -H / 2, -gr / 2);
        } else geo = new THREE.BoxGeometry(l, H, gr);
        const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: krawedz, transparent: true, opacity: kon ? (ciemny ? 0.07 : 0.12) : 0.03, depthWrite: false }));
        m.position.set((s.a.x + s.b.x) / 2 - cx, H / 2, (s.a.y + s.b.y) / 2 - cy); m.rotation.y = -Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x); g.add(m);
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: krawedz, transparent: true, opacity: (kon ? 1 : 0.35) * (s.typ === 'zewn' ? 0.8 : 0.5) }));
        e.position.copy(m.position); e.rotation.copy(m.rotation); g.add(e);
      }

      // meble: modele 3D (Kenney, CC0) przeskalowane do wymiarów z rzutu; bez modelu – bryła w kolorze warstwy
      const kolMebla = kol('var(--meble)');
      for (const mb of meble) {
        const w = modele.get(mb.rodzaj);
        if (w) { g.add(ustawModel(THREE, w, mb, mb.x - cx, mb.y - cy)); continue; }
        const b = pudelkoMebla(mb);
        const geo = new THREE.BoxGeometry(b.x1 - b.x0, mb.wys, b.y1 - b.y0);
        const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: kolMebla, transparent: true, opacity: ciemny ? 0.35 : 0.5 }));
        m.position.set((b.x0 + b.x1) / 2 - cx, mb.wys / 2, (b.y0 + b.y1) / 2 - cy); g.add(m);
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: kolMebla }));
        e.position.copy(m.position); g.add(e);
      }

      const rura = (pts: InstanceType<typeof THREE.Vector3>[], c: InstanceType<typeof THREE.Color>, r: number) => {
        const cp = new THREE.CurvePath<InstanceType<typeof THREE.Vector3>>();
        for (let i = 1; i < pts.length; i++) if (pts[i].distanceTo(pts[i - 1]) > 1e-3) cp.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
        if (!cp.curves.length) return;
        g.add(new THREE.Mesh(new THREE.TubeGeometry(cp, 8 * cp.curves.length, r, 8, false), new THREE.MeshBasicMaterial({ color: c })));
        if (ciemny) g.add(new THREE.Mesh(new THREE.TubeGeometry(cp, 8 * cp.curves.length, r * 3, 8, false), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false })));
      };

      // elektryka: trasy w podłodze (5 cm) albo w stropie (30 cm pod sufitem), zejścia do puszek
      if (el) {
        for (const t of trasy) {
          const c = new THREE.Color(t.obwod.kolor);
          for (const o of t.odcinki) { const h = o.dol ? 0.05 : H - 0.3; rura([V(o.a, h), V(o.b, h)], c, 0.018); }
        }
        for (const u of el.urzadzenia) {
          const p = polozenie(u, rz.sciany); if (!p) continue;
          const c = new THREE.Color(el.obwody.find((o) => o.id === u.obwod)?.kolor ?? '#F5B83D');
          if (u.rodzaj === 'sw') { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 20), new THREE.MeshBasicMaterial({ color: c })); m.position.copy(V(p, H - 0.02)); g.add(m); continue; }
          const dol = droga(u, czynniki, rz.kondygnacja) === 'dol';
          rura([V(p, dol ? 0.05 : H - 0.3), V(p, u.z)], c, 0.014);
          const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial({ color: c })); b.position.copy(V(p, u.z)); g.add(b);
        }
      }
      // woda: w posadzce, podejścia pionowo do wysokości baterii
      if (woda) {
        const zim = kol('var(--woda-zimna)'), cie = kol('var(--woda-ciepla)');
        for (const l of woda.zimna) rura(l.map((p) => V(p, 0.02)), zim, 0.02);
        for (const l of woda.ciepla) rura(l.map((p) => V(p, 0.05)), cie, 0.02);
        for (const l of woda.cyrkulacja) rura(l.map((p) => V(p, 0.08)), cie, 0.01);
        for (const p of wk.przybory) { const q = punktPrz(p, rz.sciany, 0.15); if (q) rura([V(q, 0.02), V(q, zw(p))], zim, 0.016); }
      }
      // przybory jako bryły (gdy widać wodę albo kanalizację)
      if (woda || kan) for (const p of wk.przybory) {
        const q = punktPrz(p, rz.sciany, 0.3); if (!q) continue;
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), new THREE.MeshLambertMaterial({ color: ciemny ? 0x1e293b : 0xffffff, transparent: true, opacity: 0.9 }));
        b.position.copy(V(q, 0.23)); g.add(b);
      }
      // kanalizacja: pod posadzką, pion przez całą wysokość i ponad strop
      if (kan) {
        const c = kol('var(--kanal)');
        if (kan.poziom.length) rura(kan.poziom.map((p) => V(p, -kan.glPion - 0.1)), c, 0.055);
        for (const p of kan.podejscia) rura(p.punkty.map((q) => V(q, -0.3)), c, SREDNICA[p.p.rodzaj] / 2000);
        if (wk.pion) rura([V(wk.pion, -kan.glPion - 0.1), V(wk.pion, H + 0.6)], c, 0.055);
      }

      const st = stan.current;
      st.dist = rozmiar * 1.7 + 2;
      const render = () => {
        const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
        renderer.setSize(w, h, false); renderer.domElement.style.width = `${w}px`; renderer.domElement.style.height = `${h}px`;
        cam.aspect = w / h; cam.updateProjectionMatrix();
        cam.position.set(Math.sin(st.yaw) * Math.cos(st.pitch) * st.dist, 1 + Math.sin(st.pitch) * st.dist, Math.cos(st.yaw) * Math.cos(st.pitch) * st.dist);
        cam.lookAt(0, 0.6, 0);
        renderer.render(scene, cam);
      };
      st.render = render; render();
      const ro = new ResizeObserver(render); ro.observe(host);
      st.dispose = () => { ro.disconnect(); renderer.dispose(); renderer.domElement.remove(); scene.traverse((o) => { if (o.userData.wspolny) return; const m = o as unknown as { geometry?: { dispose(): void } }; m.geometry?.dispose(); }); };
    })().catch((e) => setBlad(`Nie udało się pokazać 3D: ${String(e)}`));
    return () => { anulowano = true; stan.current.dispose?.(); stan.current.dispose = undefined; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [klucz]);

  const drag = useRef<[number, number, number, number] | null>(null);
  return (
    <div ref={ref} className="k3d"
      onPointerDown={(e) => { drag.current = [e.clientX, e.clientY, stan.current.yaw, stan.current.pitch]; (e.currentTarget as Element).setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { const d = drag.current; if (!d) return; stan.current.yaw = d[2] - (e.clientX - d[0]) * 0.006; stan.current.pitch = Math.max(0.12, Math.min(1.4, d[3] + (e.clientY - d[1]) * 0.005)); stan.current.render?.(); }}
      onPointerUp={() => { drag.current = null; }}
      onWheel={(e) => { stan.current.dist = Math.max(4, Math.min(80, stan.current.dist * Math.exp(e.deltaY * 0.001))); stan.current.render?.(); }}>
      {blad && <p className="field-error" style={{ padding: 16 }}>{blad}</p>}
      <span className="k3d-hint">przeciągnij – obrót · kółko – przybliżenie · ściany prześwietlone, żeby widać było instalacje</span>
    </div>
  );
}
