/**
 * Modele mebli 3D (GLB) – Kenney Furniture Kit, licencja CC0 (public/meble/LICENCJA-Kenney.txt).
 * Pliki w `public/meble/<rodzaj>.glb`, ładowane leniwie i trzymane w pamięci.
 * Przód modelu = +z (jak przód mebla na rzucie: lokalne +y), wezgłowie łóżka / plecy szafy = −z.
 */
import type * as THREE from 'three';
import type { Mebel, RodzajMebla } from '../db/schema';

type Three = typeof THREE;

/** Łóżka: wys mebla to wysokość materaca, a model ma wyższe wezgłowie – wysokość skalowana proporcjonalnie do szerokości i długości. */
const PROPORCJA_WYS: ReadonlySet<RodzajMebla> = new Set<RodzajMebla>(['lozko2', 'lozko1']);

interface Wzor { obiekt: THREE.Object3D; srodek: THREE.Vector3; min: THREE.Vector3; rozmiar: THREE.Vector3 }
const pamiec = new Map<RodzajMebla, Promise<Wzor | null>>();

function wczytaj(T: Three, rodzaj: RodzajMebla): Promise<Wzor | null> {
  let p = pamiec.get(rodzaj);
  if (!p) {
    p = (async () => {
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
      const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}meble/${rodzaj}.glb`);
      const b = new T.Box3().setFromObject(gltf.scene);
      return { obiekt: gltf.scene, srodek: b.getCenter(new T.Vector3()), min: b.min.clone(), rozmiar: b.getSize(new T.Vector3()) };
    })().catch(() => { pamiec.delete(rodzaj); return null; }); // brak pliku / błąd – bryła zastępcza, następnym razem spróbuj znowu
    pamiec.set(rodzaj, p);
  }
  return p;
}

/** Wczytuje modele potrzebnych rodzajów (równolegle). Rodzaj bez modelu → brak w mapie. */
export async function wczytajModele(T: Three, rodzaje: Iterable<RodzajMebla>): Promise<Map<RodzajMebla, Wzor>> {
  const lista = [...new Set(rodzaje)];
  const wyniki = await Promise.all(lista.map((r) => wczytaj(T, r)));
  const m = new Map<RodzajMebla, Wzor>();
  lista.forEach((r, i) => { const w = wyniki[i]; if (w) m.set(r, w); });
  return m;
}

/** Skala modelu do wymiarów mebla (m): szerokość → x, głębokość → z, wysokość → y. */
export function skalaModelu(mb: Pick<Mebel, 'rodzaj' | 'szer' | 'gl' | 'wys'>, rozmiar: { x: number; y: number; z: number }): { x: number; y: number; z: number } {
  const x = mb.szer / rozmiar.x, z = mb.gl / rozmiar.z;
  const y = PROPORCJA_WYS.has(mb.rodzaj) ? (x + z) / 2 : mb.wys / rozmiar.y;
  return { x, y, z };
}

/**
 * Kopia modelu ustawiona na rzucie: środek mebla w (x, z), stoi na posadzce, obrót jak na rzucie
 * (na rzucie obrót zgodnie z ruchem wskazówek przy osi y w dół = w 3D obrót o −kąt wokół osi Y).
 * Geometria i materiały są wspólne z wzorem – `userData.wspolny` mówi, żeby ich nie zwalniać.
 */
export function ustawModel(T: Three, w: Wzor, mb: Mebel, x: number, z: number): THREE.Object3D {
  const kopia = w.obiekt.clone(true);
  kopia.position.set(-w.srodek.x, -w.min.y, -w.srodek.z);
  const skala = new T.Group();
  const s = skalaModelu(mb, w.rozmiar);
  skala.scale.set(s.x, s.y, s.z);
  skala.add(kopia);
  const g = new T.Group();
  g.add(skala);
  g.position.set(x, 0, z);
  g.rotation.y = -(mb.obrot * Math.PI) / 180;
  g.userData.wspolny = true;
  g.traverse((o) => { o.userData.wspolny = true; });
  return g;
}
