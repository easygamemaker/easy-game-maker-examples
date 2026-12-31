/** Carrega os corpos sob demanda: uma partida usa no máximo 19, e só eles ficam na placa de vídeo. */
import * as THREE from 'three';
import { models } from 'easy-game-maker/3d';
import type { Mapas } from './uniforme.ts';

export interface Molde { cena: THREE.Object3D; mapas: Mapas; altura: number }
const guardados = new Map<string, Promise<Molde>>();
/** `menor`: placas modestas recebem as imagens pela metade, para a memória de vídeo caber num notebook. */
async function abrir(nome: string, menor: boolean): Promise<Molde> {
  const imagem = async (s: string, lado: number): Promise<THREE.Texture> => {
    const l = new THREE.ImageBitmapLoader(); l.setOptions({ premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(menor ? { resizeWidth: lado, resizeHeight: lado, resizeQuality: 'high' } : {}) });
    const t = new THREE.Texture(await l.loadAsync(`./modelos/${nome}-${s}.webp`)); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (s === 'cor') t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  const [molde, cor, normal, dados, kit] = await Promise.all([models.loadModel(`./modelos/${nome}.glb`), imagem('cor', 1024), imagem('normal', 512), imagem('dados', 512), imagem('kit', 512)]);
  let altura = 1.8; molde.scene.traverse((o) => { if (o instanceof THREE.SkinnedMesh && o.name.endsWith('0')) { o.geometry.computeBoundingBox(); altura = o.geometry.boundingBox!.max.y; } });
  return { cena: molde.scene, mapas: { cor, normal, dados, kit }, altura };
}
export function pegarMolde(nome: string, menor: boolean): Promise<Molde> {
  let p = guardados.get(nome); if (!p) { p = abrir(nome, menor); guardados.set(nome, p); p.catch(() => guardados.delete(nome)); } return p;
}
/** Tira da placa de vídeo quem não está em campo. Os dados ficam na memória e voltam sozinhos se o corpo for usado de novo. */
export async function descansar(emCampo: ReadonlySet<string>): Promise<void> {
  for (const [nome, p] of guardados) { if (emCampo.has(nome)) continue; const m = await p.catch(() => null); if (!m) continue; for (const t of Object.values(m.mapas) as THREE.Texture[]) t.dispose(); m.cena.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); }
}
