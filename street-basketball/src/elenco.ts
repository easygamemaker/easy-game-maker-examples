/** Carrega os atletas que vão jogar e solta da memória os que saíram. */
import * as THREE from 'three';
import { models, type Game } from 'easy-game-maker/3d';
import { Animador } from './anim/animador.ts';
import { desmontar } from './cena/memoria.ts';
import type { Movimentos } from './anim/movimentos.ts';

export interface Vivo { anim: Animador; corpo: THREE.Group; antes: THREE.Vector3; rumoAntes: number }

export class Elenco {
  private readonly prontos = new Map<string, Promise<Vivo>>();
  constructor(private readonly game: Game, private readonly mov: Movimentos) {}

  async escalar(ids: readonly string[]): Promise<Vivo[]> {
    const vivos = await Promise.all(ids.map((id) => this.prontos.get(id) ?? this.guardar(id)));
    for (const [id, p] of this.prontos) if (!ids.includes(id)) { this.prontos.delete(id); void p.then((v) => desmontar(v.corpo)); }
    return vivos;
  }
  private guardar(id: string): Promise<Vivo> {
    const p = this.carregar(id);
    this.prontos.set(id, p);
    p.catch(() => this.prontos.delete(id));
    return p;
  }
  private async carregar(id: string): Promise<Vivo> {
    const m = await models.loadModel(`./modelos/${id}.glb`), corpo = new THREE.Group();
    corpo.add(m.scene);
    let malha: THREE.SkinnedMesh | null = null;
    m.scene.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      malha = o; o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
      const mat = o.material as THREE.MeshStandardMaterial;
      if (mat.map) mat.map.anisotropy = 4;
      mat.metalness = 0; mat.metalnessMap = null; mat.envMapIntensity = 0.9;
    });
    if (!malha) throw new Error(`${id} sem malha`);
    const anim = new Animador(corpo, malha, this.mov);
    this.game.add(corpo);
    return { anim, corpo, antes: new THREE.Vector3(), rumoAntes: 0 };
  }
}
