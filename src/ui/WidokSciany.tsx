import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Rzut, Sciana } from '../db/schema';
import { droga, NAZWY_URZ, naLicu, naScianie, pokojPrzy, zakresLica, type CzynnikiEl, type InstalacjaEl } from '../lib/instalacje';
import { dlugoscSciany, punktWWielokacie, TYPY_SCIAN } from '../lib/rzut';
import { fmtPl } from '../lib/num';
import { CIEPLA, NAZWY_PRZ, przyboryNaScianie, SREDNICA, zo, zw, type InstalacjaWK, type Przybor } from '../lib/wodkan';

/** Widok zaznaczonej ściany pod rzutem: rozwinięcie ściany (2D) z wysokościami i strefami albo pokój w 3D. */
export function WidokSciany({ rz, inst, sciana, strona, czynniki, zamknij, wk }: { rz: Rzut; inst: InstalacjaEl; sciana: Sciana; strona: 1 | -1; czynniki: CzynnikiEl; zamknij: () => void; wk?: InstalacjaWK }) {
  const [tryb, setTryb] = useState<'3d' | '2d'>('3d');
  const zak = zakresWidoku(rz, sciana, strona);
  const pokoj = zak.pokoj;
  const L = zak.L;
  const lista = zak.lista;
  const ileWK = wk ? przyboryNaScianie(wk, sciana, strona).filter((x) => x.p.t >= zak.t0 - 1e-6 && x.p.t <= zak.t1 + 1e-6).length : 0;
  return (
    <div className="wallview">
      <div className="wv-head">
        <span className="row" style={{ gap: 8, minWidth: 0 }}><b style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{pokoj ? pokoj.nazwa : 'Ściana'} – widok ściany</b><span className="mono muted" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{fmtPl(L, 2)} m · {wk ? `${ileWK} ${ileWK === 1 ? 'przybór' : 'przybory'}` : `${lista.length} urządz.`}</span></span>
        <span className="row" style={{ gap: 8 }}>
          <div className="seg" role="group" aria-label="Widok">
            <button type="button" aria-pressed={tryb === '2d'} onClick={() => setTryb('2d')}>Widok ściany</button>
            <button type="button" aria-pressed={tryb === '3d'} onClick={() => setTryb('3d')}>3D</button>
          </div>
          <button type="button" className="btn small ghost" aria-label="Zamknij widok ściany" onClick={zamknij}>✕</button>
        </span>
      </div>
      <div className="wv-body">
        {tryb === '2d' ? (wk ? <Sciana2DWK rz={rz} wk={wk} sciana={sciana} strona={strona} /> : <Sciana2D rz={rz} inst={inst} sciana={sciana} strona={strona} czynniki={czynniki} />) : <Pokoj3D rz={rz} inst={inst} sciana={sciana} strona={strona} czynniki={czynniki} wk={wk} />}
      </div>
    </div>
  );
}

/** Kawałek ściany w pokoju, w którym kliknięto: długość, urządzenia i otwory z położeniem od lewego końca (patrząc z pokoju). */
function zakresWidoku(rz: Rzut, sciana: Sciana, strona: 1 | -1) {
  const Lc = dlugoscSciany(sciana);
  // pokój: przy środku klikniętego lica może nie być (ściana przez kilka pokoi) – szukamy w kilku miejscach
  let pokoj = null as ReturnType<typeof pokojPrzy>;
  for (const t of [0.5, 0.25, 0.75, 0.1, 0.9]) { pokoj = pokojPrzy(sciana, t, strona, rz.pokoje); if (pokoj) break; }
  const [t0, t1] = zakresLica(sciana, strona, pokoj);
  const L = (t1 - t0) * Lc;
  const lewo = (t: number) => (strona === 1 ? (t - t0) * Lc : (t1 - t) * Lc);
  const lista = naScianie(inst0(rz), sciana, strona).filter((x) => x.u.t! >= t0 - 1e-6 && x.u.t! <= t1 + 1e-6);
  return { pokoj, t0, t1, L, Lc, lewo, lista };
}
const inst0 = (rz: Rzut): InstalacjaEl => rz.elektryka ?? { urzadzenia: [], obwody: [] };

function useRozmiar(ref: React.RefObject<HTMLElement | null>) {
  const [r, setR] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setR({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el); setR({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, [ref]);
  return r;
}

/** Kolor obwodu po id. */
const kolor = (inst: InstalacjaEl, id: string) => inst.obwody.find((o) => o.id === id)?.kolor ?? 'var(--text-2)';

function Sciana2D({ rz, inst, sciana, strona, czynniki }: { rz: Rzut; inst: InstalacjaEl; sciana: Sciana; strona: 1 | -1; czynniki: CzynnikiEl }) {
  const ref = useRef<HTMLDivElement>(null);
  const { w: W, h: Hpx } = useRozmiar(ref);
  const zk = zakresWidoku(rz, sciana, strona);
  const L = zk.L, H = rz.wysokosc;
  const k = Math.max(10, Math.min((W - 200) / L, (Hpx - 72) / H));
  const x0 = (W - L * k) / 2, y0 = Hpx - 40;
  const X = (s: number) => x0 + s * k, Y = (z: number) => y0 - z * k;
  const lista = zk.lista;
  const otwory = rz.otwory.filter((o) => o.scianaId === sciana.id && o.t >= zk.t0 && o.t <= zk.t1);
  const sPos = (t: number) => zk.lewo(t);
  const strefy = [[H - 0.45, H - 0.15], [0.15, 0.45], ...(lista.some((x) => x.u.z >= 0.9 && x.u.z <= 1.4) ? [[1.0, 1.3]] : [])];
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
      {W > 0 && (
        <svg width={W} height={Hpx} role="img" aria-label="Widok ściany z urządzeniami i kablami">
          <rect x={X(0)} y={Y(H)} width={L * k} height={H * k} style={{ fill: 'var(--room-fill)', stroke: 'var(--wall-zewn)', strokeWidth: 2 }} />
          {strefy.map(([a, b], i) => <rect key={i} x={X(0)} y={Y(b)} width={L * k} height={(b - a) * k} style={{ fill: 'var(--accent-soft)', opacity: 0.7 }} />)}
          {[0.1, L - 0.3].map((s, i) => <rect key={`v${i}`} x={X(s)} y={Y(H)} width={0.2 * k} height={H * k} style={{ fill: 'var(--accent-soft)', opacity: 0.7 }} />)}
          {otwory.map((o) => {
            const sm = sPos(o.t), d = o.typ === 'okno' ? 0.9 : 0, h = Math.min(o.wys, H - d - 0.05);
            return <rect key={o.id} x={X(sm - o.szer / 2)} y={Y(d + h)} width={o.szer * k} height={h * k} style={{ fill: 'var(--surface)', stroke: o.typ === 'okno' ? 'var(--accent)' : 'var(--text)', strokeWidth: 1.5 }} />;
          })}
          {/* kable: z sufitu poziomo w górnej strefie i w dół; z podłogi pionowo w górę */}
          {lista.map(({ u }) => {
            if (u.rodzaj === 'sw') return null;
            const x = X(sPos(u.t!)), c = kolor(inst, u.obwod);
            return droga(u, czynniki, rz.kondygnacja) === 'dol'
              ? <g key={`k${u.id}`}><line x1={x} y1={Y(0) + 4} x2={x} y2={Y(u.z) + 9} style={{ stroke: c, strokeWidth: 2.5, strokeDasharray: '6 4' }} /><path d={`M${x - 5} ${Y(0) + 12}l5 -6l5 6`} style={{ fill: 'none', stroke: c, strokeWidth: 1.5 }} /></g>
              : <line key={`k${u.id}`} x1={x} y1={Y(H - 0.3)} x2={x} y2={Y(u.z) - 9} style={{ stroke: c, strokeWidth: 2.5 }} />;
          })}
          {(() => { const gora = lista.filter((x) => x.u.rodzaj !== 'sw' && droga(x.u, czynniki, rz.kondygnacja) === 'gora'); if (!gora.length) return null; const xs = gora.map((x) => X(sPos(x.u.t!))); return <line x1={Math.min(X(0.2), ...xs)} y1={Y(H - 0.3)} x2={Math.max(...xs)} y2={Y(H - 0.3)} style={{ stroke: kolor(inst, gora[0].u.obwod), strokeWidth: 2.5 }} />; })()}
          {lista.map(({ u }) => {
            const x = X(sPos(u.t!)), c = kolor(inst, u.obwod), y = Y(u.z);
            const podw = u.rodzaj === 'gn2' || u.rodzaj === 'wl2';
            return (
              <g key={u.id}>
                <title>{NAZWY_URZ[u.rodzaj]}{u.opis ? ` – ${u.opis}` : ''} · {Math.round(u.z * 100)} cm</title>
                <rect x={x - 9} y={y - 9} width={18} height={18} rx={3} style={{ fill: 'var(--surface)', stroke: c, strokeWidth: 2 }} />
                {podw && <rect x={x + 9} y={y - 9} width={18} height={18} rx={3} style={{ fill: 'var(--surface)', stroke: c, strokeWidth: 2 }} />}
                <text x={x + (podw ? 32 : 14)} y={y + 4} style={{ fill: 'var(--text-2)', fontSize: 11, fontFamily: 'var(--mono)' }}>{Math.round(u.z * 100)}</text>
              </g>
            );
          })}
          <line x1={X(0)} y1={y0 + 16} x2={X(L)} y2={y0 + 16} style={{ stroke: 'var(--text-2)' }} />
          <text x={X(L / 2)} y={y0 + 30} textAnchor="middle" style={{ fill: 'var(--text-2)', fontSize: 11, fontFamily: 'var(--mono)' }}>{fmtPl(L, 2)} m</text>
          <text x={X(0) - 10} y={Y(H / 2)} textAnchor="end" style={{ fill: 'var(--text-2)', fontSize: 11, fontFamily: 'var(--mono)' }}>{fmtPl(H, 2)}</text>
          <text x={X(L) + 12} y={Y(H - 0.3) + 4} style={{ fill: 'var(--accent)', fontSize: 11 }}>kable z sufitu</text>
          <text x={X(L) + 12} y={Y(0.3) + 4} style={{ fill: 'var(--accent)', fontSize: 11 }}>{czynniki.podwieszany ? 'strefa dolna' : 'kable z podłogi'}</text>
        </svg>
      )}
      <span className="wv-hint top">wysokości w cm od podłogi · niebieskie pasy – strefy kabli, tam nie wiercić</span>
    </div>
  );
}

function Pokoj3D({ rz, inst, sciana, strona, czynniki, wk }: { rz: Rzut; inst: InstalacjaEl; sciana: Sciana; strona: 1 | -1; czynniki: CzynnikiEl; wk?: InstalacjaWK }) {
  const ref = useRef<HTMLDivElement>(null);
  const stan = useRef<{ yaw: number; pitch: number; dist: number; render?: () => void; dispose?: () => void }>({ yaw: 0, pitch: 0.45, dist: 8 });
  const [blad, setBlad] = useState('');
  useEffect(() => {
    let anulowano = false;
    (async () => {
      const THREE = await import('three');
      if (anulowano || !ref.current) return;
      const el = ref.current;
      const css = getComputedStyle(document.documentElement);
      const kol = (v: string, z: string) => new THREE.Color(css.getPropertyValue(v).trim() || z);
      const ciemny = document.documentElement.dataset.theme === 'dark' || (document.documentElement.dataset.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setBlad('Ten komputer nie obsługuje widoku 3D (WebGL). Użyj „Widok ściany”.'); return; }
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      el.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9690, 2.6));
      const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(5, 8, 4); scene.add(sun);
      const H = rz.wysokosc;
      const zk = zakresWidoku(rz, sciana, strona);
      const pokoj = zk.pokoj;
      const L = zk.L, Lc = zk.Lc;
      const srodekSciany = naLicu(sciana, (zk.t0 + zk.t1) / 2, strona);
      const pts = pokoj?.punkty ?? [];
      const cx = pts.length ? pts.reduce((a, p) => a + p.x, 0) / pts.length : srodekSciany.x, cy = pts.length ? pts.reduce((a, p) => a + p.y, 0) / pts.length : srodekSciany.y;
      const mat = (c: number | InstanceType<typeof THREE.Color>, op = 1) => new THREE.MeshLambertMaterial({ color: c, transparent: op < 1, opacity: op });
      // podłoga pokoju
      if (pts.length >= 3) {
        const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x - cx, -(p.y - cy))));
        const fl = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat(ciemny ? 0x2a2e33 : 0xe7e3da));
        fl.rotation.x = -Math.PI / 2; scene.add(fl);
      }
      // ściany pokoju (krawędzie wielokąta); zaznaczona – pełna
      const ux = (sciana.b.x - sciana.a.x) / Lc, uy = (sciana.b.y - sciana.a.y) / Lc;
      const nx = -uy * strona, ny = ux * strona; // normalna lica w stronę pokoju
      const T = TYPY_SCIAN[sciana.typ].grubosc;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const len = Math.hypot(b.x - a.x, b.y - a.y); if (len < 0.05) continue;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        // krawędź równoległa do zaznaczonej ściany i najbliżej niej = ta ściana
        const rown = Math.abs(((b.x - a.x) / len) * uy - ((b.y - a.y) / len) * ux) < 0.05;
        const odl = Math.abs((mx - srodekSciany.x) * nx + (my - srodekSciany.y) * ny);
        if (rown && odl < T + 0.3) continue;
        const m = new THREE.Mesh(new THREE.BoxGeometry(len, H, 0.06), new THREE.MeshLambertMaterial({ color: ciemny ? 0x4a4f57 : 0xe9e6df, transparent: true, opacity: 0.22, depthWrite: false }));
        m.position.set(mx - cx, H / 2, my - cy); m.rotation.y = -Math.atan2(b.y - a.y, b.x - a.x); scene.add(m);
      }
      const sel = new THREE.Mesh(new THREE.BoxGeometry(L, H, 0.06), mat(ciemny ? 0x353b4a : 0xf7f7f5));
      sel.position.set(srodekSciany.x - nx * 0.03 - cx, H / 2, srodekSciany.y - ny * 0.03 - cy); sel.rotation.y = -Math.atan2(uy, ux); scene.add(sel);
      const ramka = new THREE.LineSegments(new THREE.EdgesGeometry(sel.geometry), new THREE.LineBasicMaterial({ color: kol('--accent', '#2B59C3') }));
      ramka.position.copy(sel.position); ramka.rotation.copy(sel.rotation); scene.add(ramka);
      // otwory na zaznaczonej ścianie
      for (const o of rz.otwory.filter((x) => x.scianaId === sciana.id && x.t >= zk.t0 && x.t <= zk.t1)) {
        const d = o.typ === 'okno' ? 0.9 : 0, h = Math.min(o.wys, H - d - 0.05);
        const p = naLicu(sciana, o.t, strona, 0.005);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(o.szer, h), new THREE.MeshBasicMaterial({ color: o.typ === 'okno' ? 0x9cc3e6 : 0x8a7560, side: THREE.DoubleSide }));
        m.position.set(p.x - cx, d + h / 2, p.y - cy); m.rotation.y = -Math.atan2(uy, ux); scene.add(m);
      }
      // urządzenia i kable
      /** Punkt na licu: t wzdłuż całej ściany, przesunięcie ds (m) wzdłuż osi. */
      const P = (t: number, z: number, w = 0.012, ds = 0) => { const p = naLicu(sciana, t + ds / Lc, strona, w); return new THREE.Vector3(p.x - cx, z, p.y - cy); };
      const lista = wk ? [] : zk.lista;
      const gora = lista.filter((x) => x.u.rodzaj !== 'sw' && droga(x.u, czynniki, rz.kondygnacja) === 'gora');
      const tuba = (pkt: InstanceType<typeof THREE.Vector3>[], c: string) => {
        const cp = new THREE.CurvePath<InstanceType<typeof THREE.Vector3>>();
        for (let i = 1; i < pkt.length; i++) cp.add(new THREE.LineCurve3(pkt[i - 1], pkt[i]));
        scene.add(new THREE.Mesh(new THREE.TubeGeometry(cp, 16 * pkt.length, 0.018, 8, false), mat(new THREE.Color(c))));
      };
      if (gora.length) { const ts = gora.map((x) => x.u.t!); tuba([P(Math.min(...ts), H - 0.3), P(Math.max(...ts), H - 0.3)], kolor(inst, gora[0].u.obwod)); }
      for (const { u } of lista) {
        const s = u.t!;
        const c = kolor(inst, u.obwod);
        const n = u.rodzaj === 'gn2' || u.rodzaj === 'wl2' ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const box = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.02), mat(0xffffff));
          box.position.copy(P(s, u.z, 0.012, i * 0.08)); box.rotation.y = -Math.atan2(uy, ux); scene.add(box);
          const r = new THREE.LineSegments(new THREE.EdgesGeometry(box.geometry), new THREE.LineBasicMaterial({ color: new THREE.Color(c) }));
          r.position.copy(box.position); r.rotation.copy(box.rotation); scene.add(r);
        }
        if (droga(u, czynniki, rz.kondygnacja) === 'dol') {
          const a = P(s, 0.02), f = P(s, 0.02, 0.3);
          tuba([f, a, P(s, u.z - 0.05)], c);
        } else tuba([P(s, H - 0.3), P(s, u.z + 0.05)], c);
      }
      if (wk) {
        // przybory na zaznaczonej ścianie: bryła, woda z posadzki (zimna / ciepła), odpływ w dół pod posadzkę
        const zim = kol('--woda-zimna', '#1F7A99').getHex(), cie = kol('--woda-ciepla', '#C2410C').getHex(), kan = kol('--kanal', '#8A5A12').getHex();
        const rura = (pkt: InstanceType<typeof THREE.Vector3>[], c: number, r: number) => {
          const cp = new THREE.CurvePath<InstanceType<typeof THREE.Vector3>>();
          for (let i = 1; i < pkt.length; i++) cp.add(new THREE.LineCurve3(pkt[i - 1], pkt[i]));
          scene.add(new THREE.Mesh(new THREE.TubeGeometry(cp, 16 * pkt.length, r, 10, false), mat(c)));
        };
        const rot = -Math.atan2(uy, ux);
        for (const { p } of przyboryNaScianie(wk, sciana, strona).filter((x) => x.p.t >= zk.t0 - 1e-6 && x.p.t <= zk.t1 + 1e-6)) {
          const [w, h, g, z] = BRYLA[p.rodzaj];
          const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, g), mat(p.rodzaj === 'pr' ? (ciemny ? 0x3a4048 : 0xdcdcdc) : 0xffffff, p.rodzaj === 'pr' ? 0.7 : 1));
          b.position.copy(P(p.t, z + h / 2, 0.012 + g / 2)); b.rotation.y = rot; scene.add(b);
          const r = new THREE.LineSegments(new THREE.EdgesGeometry(b.geometry), new THREE.LineBasicMaterial({ color: ciemny ? 0x8a8f96 : 0x9a9690 }));
          r.position.copy(b.position); r.rotation.copy(b.rotation); scene.add(r);
          const wz = zw(p);
          rura([P(p.t, -0.15, 0.03, -0.08), P(p.t, wz, 0.03, -0.08)], zim, 0.012);
          if (CIEPLA[p.rodzaj]) rura([P(p.t, -0.15, 0.03, 0.08), P(p.t, wz, 0.03, 0.08)], cie, 0.012);
          const o = zo(p), d = SREDNICA[p.rodzaj] / 2000;
          rura(o > 0 ? [P(p.t, o, 0.05), P(p.t, -0.3, 0.05), P(p.t, -0.3, 0.6)] : [P(p.t, -0.05, 0.3), P(p.t, -0.3, 0.3), P(p.t, -0.3, 0.8)], kan, Math.max(0.02, d));
        }
        if (wk.pion && pokoj && punktWWielokacie(wk.pion, pts)) rura([new THREE.Vector3(wk.pion.x - cx, -0.4, wk.pion.y - cy), new THREE.Vector3(wk.pion.x - cx, H + 0.3, wk.pion.y - cy)], kan, 0.055);
        const fl = scene.children.find((o) => (o as { geometry?: { type?: string } }).geometry?.type === 'ShapeGeometry');
        if (fl) { const m = (fl as unknown as { material: { transparent: boolean; opacity: number } }).material; m.transparent = true; m.opacity = 0.55; }
      }
      // punkty światła w pokoju
      for (const u of (wk ? [] : inst.urzadzenia).filter((x) => x.rodzaj === 'sw' && x.x != null && pokoj && punktWWielokacie({ x: x.x, y: x.y! }, pts))) {
        const l = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 24), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x333333 }));
        l.position.set(u.x! - cx, H - 0.02, u.y! - cy); scene.add(l);
      }
      const st = stan.current;
      st.yaw = Math.atan2(nx, ny) + 0.45;
      const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
      st.dist = (pts.length ? Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) : L) * 1.05 + 2;
      const render = () => {
        const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
        renderer.setSize(w, h, false); renderer.domElement.style.width = `${w}px`; renderer.domElement.style.height = `${h}px`;
        cam.aspect = w / h; cam.updateProjectionMatrix();
        cam.position.set(Math.sin(st.yaw) * Math.cos(st.pitch) * st.dist, 1.2 + Math.sin(st.pitch) * st.dist, Math.cos(st.yaw) * Math.cos(st.pitch) * st.dist);
        cam.lookAt(0, 1.1, 0);
        renderer.render(scene, cam);
      };
      st.render = render; render();
      const ro = new ResizeObserver(render); ro.observe(el);
      st.dispose = () => { ro.disconnect(); renderer.dispose(); renderer.domElement.remove(); scene.traverse((o) => { const m = o as unknown as { geometry?: { dispose(): void } }; m.geometry?.dispose(); }); };
    })().catch((e) => setBlad(`Nie udało się pokazać 3D: ${String(e)}`));
    return () => { anulowano = true; stan.current.dispose?.(); stan.current.dispose = undefined; };
  }, [rz, inst, sciana, strona, czynniki, wk]);

  const drag = useRef<[number, number, number, number] | null>(null);
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, cursor: 'grab', touchAction: 'none' }}
      onPointerDown={(e) => { drag.current = [e.clientX, e.clientY, stan.current.yaw, stan.current.pitch]; (e.currentTarget as Element).setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { const d = drag.current; if (!d) return; stan.current.yaw = d[2] - (e.clientX - d[0]) * 0.008; stan.current.pitch = Math.max(0.05, Math.min(1.3, d[3] + (e.clientY - d[1]) * 0.006)); stan.current.render?.(); }}
      onPointerUp={() => { drag.current = null; }}
      onWheel={(e) => { stan.current.dist = Math.max(3, Math.min(30, stan.current.dist * Math.exp(e.deltaY * 0.001))); stan.current.render?.(); }}>
      {blad && <p className="field-error" style={{ padding: 16 }}>{blad}</p>}
      <span className="wv-hint">przeciągnij, żeby obrócić · kółko – przybliż</span>
    </div>
  );
}

/** Bryła przyboru w 3D: szerokość, wysokość, głębokość, wysokość spodu nad posadzką (m). */
const BRYLA: Record<Przybor['rodzaj'], [number, number, number, number]> = {
  wc: [0.38, 0.4, 0.55, 0], um: [0.6, 0.15, 0.45, 0.7], pr: [0.9, 0.02, 0.9, 0], wa: [1.7, 0.55, 0.75, 0], zl: [0.8, 0.2, 0.5, 0.7], zm: [0.6, 0.82, 0.57, 0], pk: [0.6, 0.85, 0.6, 0],
};

/** Widok ściany dla wody i kanalizacji: przybory, wysokości podejść wody i odpływów. */
function Sciana2DWK({ rz, wk, sciana, strona }: { rz: Rzut; wk: InstalacjaWK; sciana: Sciana; strona: 1 | -1 }) {
  const ref = useRef<HTMLDivElement>(null);
  const { w: W, h: Hpx } = useRozmiar(ref);
  const zk = zakresWidoku(rz, sciana, strona);
  const L = zk.L, H = rz.wysokosc;
  const k = Math.max(10, Math.min((W - 260) / L, (Hpx - 80) / (H + 0.3)));
  const x0 = (W - 140 - L * k) / 2, y0 = Hpx - 52;
  const X = (s: number) => x0 + s * k, Y = (z: number) => y0 - z * k;
  const lista = przyboryNaScianie(wk, sciana, strona).filter((x) => x.p.t >= zk.t0 - 1e-6 && x.p.t <= zk.t1 + 1e-6);
  const otwory = rz.otwory.filter((o) => o.scianaId === sciana.id && o.t >= zk.t0 && o.t <= zk.t1);
  const mono = { fontSize: 11, fontFamily: 'var(--mono)' } as const;
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
      {W > 0 && (
        <svg width={W} height={Hpx} role="img" aria-label="Widok ściany z podejściami wody i odpływami">
          <rect x={X(0)} y={Y(H)} width={L * k} height={H * k} style={{ fill: 'var(--room-fill)', stroke: 'var(--wall-zewn)', strokeWidth: 2 }} />
          <rect x={X(0)} y={Y(0)} width={L * k} height={0.15 * k} style={{ fill: 'var(--accent-soft)' }} />
          <text x={X(0) - 8} y={Y(-0.075) + 4} textAnchor="end" style={{ fill: 'var(--text-2)', fontSize: 11 }}>pod posadzką</text>
          {otwory.map((o) => {
            const sm = zk.lewo(o.t), d = o.typ === 'okno' ? 0.9 : 0, h = Math.min(o.wys, H - d - 0.05);
            return <rect key={o.id} x={X(sm - o.szer / 2)} y={Y(d + h)} width={o.szer * k} height={h * k} style={{ fill: 'var(--surface)', stroke: o.typ === 'okno' ? 'var(--accent)' : 'var(--text)', strokeWidth: 1.5 }} />;
          })}
          {lista.map(({ p }) => {
            const s = zk.lewo(p.t);
            const [bw, bh, , bz] = BRYLA[p.rodzaj];
            const wz = zw(p), o = zo(p), ciepla = CIEPLA[p.rodzaj];
            const dx = Math.min(0.1, bw / 4);
            const rura = (sx: number, kol: string, poL: boolean) => (
              <g key={kol}>
                <line x1={X(sx)} y1={Y(-0.12)} x2={X(sx)} y2={Y(wz)} style={{ stroke: kol, strokeWidth: 3 }} />
                <circle cx={X(sx)} cy={Y(wz)} r={5} style={{ fill: 'var(--surface)', stroke: kol, strokeWidth: 2 }} />
                <text x={X(sx) + (poL ? -10 : 10)} y={Y(wz) + 4} textAnchor={poL ? 'end' : 'start'} style={{ ...mono, fill: 'var(--text-2)' }}>{Math.round(wz * 100)}</text>
              </g>
            );
            return (
              <g key={p.id}>
                <title>{NAZWY_PRZ[p.rodzaj]} · woda {Math.round(wz * 100)} cm{o > 0 ? ` · odpływ Ø${SREDNICA[p.rodzaj]} ${Math.round(o * 100)} cm` : ''}</title>
                <rect x={X(s - bw / 2)} y={Y(bz + Math.max(bh, 0.03))} width={bw * k} height={Math.max(bh, 0.03) * k} rx={4} style={{ fill: p.rodzaj === 'pr' ? 'var(--accent-soft)' : 'var(--surface)', stroke: 'var(--text-2)', strokeWidth: 1 }} />
                <text x={Math.min(X(L) - 44, Math.max(X(0) + 44, X(s)))} y={Math.max(Y(Math.max(bz + bh, wz)) - 20, Y(H) + 20)} textAnchor="middle" style={{ fill: 'var(--text)', fontSize: 12, fontWeight: 600 }}>{NAZWY_PRZ[p.rodzaj].replace(/ \(.*\)/, '')}</text>
                {rura(ciepla ? s - dx : s, 'var(--woda-zimna)', true)}
                {ciepla && rura(s + dx, 'var(--woda-ciepla)', false)}
                {o > 0 ? (
                  <g>
                    <line x1={X(s)} y1={Y(o)} x2={X(s)} y2={Y(-0.15)} style={{ stroke: 'var(--kanal)', strokeWidth: 5, strokeDasharray: '7 4' }} />
                    <circle cx={X(s)} cy={Y(o)} r={8} style={{ fill: 'var(--surface)', stroke: 'var(--kanal)', strokeWidth: 2 }} />
                    <text x={X(s)} y={Y(o) + 24} textAnchor="middle" style={{ ...mono, fill: 'var(--kanal)', paintOrder: 'stroke', stroke: 'var(--room-fill)', strokeWidth: 3 }}>Ø{SREDNICA[p.rodzaj]} · {Math.round(o * 100)}</text>
                  </g>
                ) : <g><line x1={X(s - Math.min(0.4, bw / 2 - 0.05))} y1={Y(0) + 3} x2={X(s + Math.min(0.4, bw / 2 - 0.05))} y2={Y(0) + 3} style={{ stroke: 'var(--kanal)', strokeWidth: 5 }} /><text x={X(s)} y={Y(-0.15) + 16} textAnchor="middle" style={{ ...mono, fill: 'var(--kanal)' }}>Ø{SREDNICA[p.rodzaj]}</text></g>}
              </g>
            );
          })}
          {!lista.length && <text x={X(L / 2)} y={Y(H / 2)} textAnchor="middle" style={{ fill: 'var(--text-2)', fontSize: 13 }}>Na tej ścianie nie ma przyborów</text>}
          <line x1={X(0)} y1={y0 + 32} x2={X(L)} y2={y0 + 32} style={{ stroke: 'var(--text-2)' }} />
          <text x={X(L / 2)} y={y0 + 46} textAnchor="middle" style={{ ...mono, fill: 'var(--text-2)' }}>{fmtPl(L, 2)} m</text>
          <g transform={`translate(${X(L) + 24} ${Y(H) + 8})`} style={{ fontSize: 12 }}>
            <line x1={0} y1={0} x2={24} y2={0} style={{ stroke: 'var(--woda-zimna)', strokeWidth: 3 }} /><text x={32} y={4} style={{ fill: 'var(--text-2)' }}>zimna</text>
            <line x1={0} y1={20} x2={24} y2={20} style={{ stroke: 'var(--woda-ciepla)', strokeWidth: 3 }} /><text x={32} y={24} style={{ fill: 'var(--text-2)' }}>ciepła</text>
            <line x1={0} y1={40} x2={24} y2={40} style={{ stroke: 'var(--kanal)', strokeWidth: 4, strokeDasharray: '6 3' }} /><text x={32} y={44} style={{ fill: 'var(--text-2)' }}>odpływ</text>
          </g>
        </svg>
      )}
      <span className="wv-hint top">wysokości w cm od gotowej posadzki</span>
    </div>
  );
}
