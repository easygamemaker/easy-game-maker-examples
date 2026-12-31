/** Os 23 corpos em campo: 22 atletas e o árbitro, com três níveis de detalhe cada. Hot path: mutates in place for per-frame speed. */
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Game } from 'easy-game-maker/3d';
import { Animador, type Situacao } from './anim/animador.ts';
import type { Movimentos } from './anim/movimentos.ts';
import { vestir } from './cena/atleta.ts';
import { descansar, pegarMolde, type Molde } from './cena/moldes.ts';
import { vestirSimples, type Kit, type Mapas } from './cena/uniforme.ts';

export interface Vivo { corpo: string; anim: Animador; raiz: THREE.Group; niveis: THREE.SkinnedMesh[]; x: number; z: number; rumo: number; nivel: number; altura: number; mapas: Mapas; materiais: THREE.Material[]; atraso: number; base?: THREE.MeshStandardMaterial; vestido?: boolean }

export class Elenco {
  readonly vivos: Vivo[] = [];
  private quadro = 0;
  private pedido = 0;
  constructor(private readonly game: Game, private readonly mov: Movimentos, private readonly leve: boolean, private readonly menor: boolean) {}
  /** Traz os 23 corpos da partida. Devolve falso quando outro pedido chegou no meio do caminho. Depois é preciso uniformizar. */
  async trazer(nomes: readonly string[]): Promise<boolean> {
    const meu = ++this.pedido, unicos = [...new Set(nomes)], moldes = new Map(await Promise.all(unicos.map(async (n) => [n, await pegarMolde(n, this.menor)] as const))); if (meu !== this.pedido) return false;
    nomes.forEach((n, i) => { const v = this.vivos[i]; if (v?.corpo === n) return; if (v) this.dispensar(v); this.vivos[i] = this.criar(n, moldes.get(n)!, i); });
    void descansar(new Set(nomes)); return true;
  }
  private criar(corpo: string, { cena, mapas, altura }: Molde, i: number): Vivo {
    const raiz = new THREE.Group(), copia = clone(cena), niveis: THREE.SkinnedMesh[] = []; raiz.add(copia);
    copia.traverse((o) => { if (o instanceof THREE.SkinnedMesh) { o.castShadow = !this.leve; o.receiveShadow = false; o.frustumCulled = false; niveis[+o.name.slice(-1)] = o; } }); copia.updateMatrixWorld(true);
    if (this.leve) for (const k of [0, 1]) niveis[k]!.visible = false;
    const m = new THREE.MeshStandardMaterial({ map: mapas.cor, normalMap: mapas.normal, roughnessMap: mapas.dados }); for (const n of niveis) n.material = m; this.game.scene.add(raiz);
    return { corpo, anim: new Animador(raiz, niveis[0]!, this.mov, i), raiz, niveis, x: 0, z: 0, rumo: 0, nivel: -1, altura, mapas, materiais: [m], atraso: 0 };
  }
  private dispensar(v: Vivo): void { v.raiz.removeFromParent(); for (const m of v.materiais) m.dispose(); v.base?.dispose(); for (const n of v.niveis) n.skeleton.dispose(); }
  /** Troca os uniformes. Os materiais antigos saem da memória; as texturas são divididas e ficam. */
  uniformizar(kits: readonly Kit[]): void {
    this.vivos.forEach((v, i) => {
      const kit = kits[i]!, longe = vestirSimples(v.mapas, v.altura, kit); let perto: THREE.Material = longe;
      if (!this.leve) { const m = (v.base ??= v.niveis[0]!.material as THREE.MeshStandardMaterial).clone(); const malha = v.niveis[0]!; malha.material = m; vestir(malha, kit, v.mapas.kit); perto = m; }
      if (v.vestido) for (const m of v.materiais) m.dispose(); v.vestido = true; v.materiais = [perto, longe];
      v.niveis[0]!.material = v.niveis[1]!.material = perto; v.niveis[2]!.material = longe;
    });
  }
  cortar(): void { for (const v of this.vivos) v.anim.cortar(); }
  /** `essencial`: atletas que sempre recebem a conta completa. */
  passar(i: number, s: Situacao, dt: number, camera: THREE.PerspectiveCamera, essencial: boolean, visivel: boolean): void {
    const v = this.vivos[i]!; v.raiz.visible = visivel; if (!visivel) return;
    const longe = Math.hypot(camera.position.x - s.x, camera.position.y - 1, camera.position.z - s.z) * Math.tan((camera.fov * Math.PI) / 360), nivel = this.leve ? 2 : longe < 3 ? 0 : longe < 8.5 ? 1 : 2;
    if (nivel !== v.nivel) { v.nivel = nivel; v.niveis.forEach((m, k) => { m.visible = k === nivel; }); }
    // Quem está longe da jogada atualiza a pose em quadros alternados; o corpo continua andando em todos.
    v.atraso += dt; if (!essencial && (this.quadro + i) % (this.leve ? 3 : 2)) { v.raiz.position.set(s.x, 0, s.z); return; }
    v.anim.passar(s, v.atraso, essencial ? 'cheio' : 'leve'); v.atraso = 0;
  }
  virar(): void { this.quadro++; }
}
