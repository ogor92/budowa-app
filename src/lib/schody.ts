import type { Punkt, Schody } from '../db/schema';

/**
 * Schody dwubiegowe zabiegowe w kształcie „U” (zwrot o 180°), wymiary w metrach.
 * Bieg dolny w pasie y ∈ [yDol0, yDol1] od x = xStart w prawo do strefy zwrotu (szerokość = szer. pasa), stopnie
 * zabiegowe promieniście z punktu w środku zwrotu, bieg górny w pasie y ∈ [yGora0, yDol0] w lewo do x = xKoniec.
 */
export function schodyU(o: { xStart: number; xKoniec: number; xSciana: number; yGora0: number; yDol0: number; yDol1: number; stopnieDol: number; zabiegowe: number; stopnieGora: number; ciecie?: number; id?: string }): Schody {
  const zw = o.xSciana - (o.yDol1 - o.yDol0); // początek strefy zwrotu
  const P = (x: number, y: number): Punkt => ({ x, y });
  const stopnie: [Punkt, Punkt][] = [];
  const krokD = (zw - o.xStart) / o.stopnieDol;
  for (let k = 0; k <= o.stopnieDol; k++) { const x = o.xStart + k * krokD; stopnie.push([P(x, o.yDol0), P(x, o.yDol1)]); }
  // zabiegowe: promienie z punktu (zw, yDol0) do krawędzi strefy zwrotu
  const piv = P(zw, o.yDol0);
  for (let j = 1; j < o.zabiegowe + 1; j++) {
    const kat = Math.PI / 2 - (j * Math.PI) / (o.zabiegowe + 1); // od dołu (+90°) do góry (−90°), przez prawo (0°)
    const dx = Math.cos(kat), dy = Math.sin(kat);
    const tx = dx > 1e-9 ? (o.xSciana - piv.x) / dx : Infinity;
    const ty = dy > 1e-9 ? (o.yDol1 - piv.y) / dy : dy < -1e-9 ? (o.yGora0 - piv.y) / dy : Infinity;
    const t = Math.min(tx, ty);
    stopnie.push([piv, P(piv.x + dx * t, piv.y + dy * t)]);
  }
  const krokG = (zw - o.xKoniec) / o.stopnieGora;
  for (let k = 0; k <= o.stopnieGora; k++) { const x = zw - k * krokG; stopnie.push([P(x, o.yGora0), P(x, o.yDol0)]); }
  const sD = (o.yDol0 + o.yDol1) / 2, sG = (o.yGora0 + o.yDol0) / 2, r = (sD - sG) / 2, cy = (sD + sG) / 2;
  const luk: Punkt[] = [];
  for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 - (i * Math.PI) / 8; luk.push(P(zw + r * Math.cos(a), cy + r * Math.sin(a))); }
  return {
    id: o.id ?? 'schody',
    obrys: [P(o.xStart, o.yDol0), P(o.xKoniec, o.yDol0), P(o.xKoniec, o.yGora0), P(o.xSciana, o.yGora0), P(o.xSciana, o.yDol1), P(o.xStart, o.yDol1)],
    stopnie,
    bieg: [P(o.xStart + 0.12, sD), P(zw, sD), ...luk.slice(1, -1), P(zw, sG), P(o.xKoniec + 0.08, sG)],
    balustrada: [[P(o.xKoniec, o.yDol0), P(zw, o.yDol0)]],
    ...(o.ciecie !== undefined ? { ciecie: o.ciecie } : {}),
  };
}
