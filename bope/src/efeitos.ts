import * as THREE from 'three';
import type { Game } from 'easy-game-maker/3d';
import { criarFogo, type Fogo } from './fogo';
import type { Ponto } from './logica';

/** O que cada tiro e cada explosão deixam no mundo. Hot path: mutates in place for per-frame speed. */

function mancha(passos: readonly (readonly [number, string])[]): THREE.CanvasTexture {
  const tela = document.createElement('canvas');
  tela.width = tela.height = 128;
  const c = tela.getContext('2d');
  if (c) {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 62);
    for (const [em, cor] of passos) g.addColorStop(em, cor);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(tela);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const adesivo = (map: THREE.Texture): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 1 });

const QUANTOS = { marcas: 70, riscos: 14, capsulas: 24, queimas: 8 } as const;
const VELOCIDADE_RISCO = 210;
const COMPRIDO = 5;
const POEIRA = [0.42, 0.35, 0.28] as const;
const ESCURA = [0.085, 0.062, 0.048] as const;

export interface Efeitos {
  readonly fogo: Fogo;
  risco(de: THREE.Vector3, para: THREE.Vector3): void;
  impacto(ponto: THREE.Vector3, normal: THREE.Vector3): void;
  acerto(ponto: THREE.Vector3, rumo: THREE.Vector3): void;
  bafo(ponto: THREE.Vector3, rumo: THREE.Vector3): void;
  capsula(de: THREE.Vector3): void;
  explosao(centro: THREE.Vector3): void;
  passar(dt: number, piso: (z: number) => number): void;
  limpar(): void;
}

export function criarEfeitos(game: Game): Efeitos {
  const fogo = criarFogo();
  const lista = <T>(n: number, criar: () => T): T[] => Array.from({ length: n }, criar);
  const matMarca = adesivo(mancha([[0, 'rgba(12,10,9,1)'], [0.2, 'rgba(20,17,15,.95)'], [0.34, 'rgba(150,138,124,.75)'], [0.6, 'rgba(120,108,96,.3)'], [1, 'rgba(120,108,96,0)']]));
  const matQueima = adesivo(mancha([[0, 'rgba(8,7,6,.96)'], [0.45, 'rgba(14,11,9,.85)'], [0.75, 'rgba(26,20,16,.4)'], [1, 'rgba(30,24,20,0)']]));
  const marcas = lista(QUANTOS.marcas, () => new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.13), matMarca));
  const queimas = lista(QUANTOS.queimas, () => new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), matQueima));
  const matRisco = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 4, 1.7), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  const riscos = lista(QUANTOS.riscos, () => ({ malha: new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.001, 1, 5).rotateX(Math.PI / 2), matRisco), de: new THREE.Vector3(), rumo: new THREE.Vector3(), longe: 0, foi: 0 }));
  const latao = new THREE.MeshStandardMaterial({ color: '#c08a3e', metalness: 1, roughness: 0.32 });
  const capsulas = lista(QUANTOS.capsulas, () => ({ malha: new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.04, 8), latao), vel: new THREE.Vector3(), solta: false }));
  const soltos = [...marcas, ...queimas, ...riscos.map((r) => r.malha), ...capsulas.map((c) => c.malha)];
  for (const m of soltos) {
    m.visible = false;
    game.add(m);
  }
  game.add(fogo.grupo);
  const vez = { marca: 0, risco: 0, capsula: 0, queima: 0 };
  const alvo = new THREE.Vector3();
  const v = new THREE.Vector3();
  const r = Math.random;

  return {
    fogo,
    risco(de, para): void {
      const s = riscos[vez.risco++ % QUANTOS.riscos];
      const longe = de.distanceTo(para);
      if (!s || longe < 3) return;
      s.de.copy(de);
      s.rumo.copy(para).sub(de).normalize();
      s.malha.position.copy(de);
      s.malha.lookAt(para);
      s.malha.scale.set(1, 1, 0.01);
      s.malha.visible = true;
      Object.assign(s, { longe, foi: 0 });
    },
    impacto(ponto, normal): void {
      const m = marcas[vez.marca++ % QUANTOS.marcas];
      if (m) {
        m.position.copy(ponto).addScaledVector(normal, 0.004);
        m.lookAt(alvo.copy(m.position).add(normal));
        m.rotateZ(vez.marca * 1.7);
        m.scale.setScalar(0.75 + r() * 0.6);
        m.visible = true;
      }
      fogo.faiscas(ponto, { quantas: 9, forca: 7, vida: 0.16, rumo: normal, abre: 0.9, grossa: 0.007 });
      fogo.faiscas(ponto, { quantas: 7, forca: 4, vida: 0.6, rumo: normal, abre: 0.7, grossa: 0.012, cor: [0.3, 0.22, 0.16] });
      for (let i = 0; i < 2; i++) fogo.fumaca(ponto, { tamanho: 0.12, cresce: 0.55 + r() * 0.4, vida: 0.7 + r() * 0.5, forca: 0.5, cor: POEIRA, vel: v.copy(normal).multiplyScalar(0.7 + r()) });
    },
    acerto(ponto, rumo): void {
      // A estrela curta que confirma o tiro no alvo, mesmo no meio da névoa.
      fogo.faiscas(ponto, { quantas: 14, forca: 8, vida: 0.09, grossa: 0.01, peso: 0, cor: [16, 12, 7] });
      fogo.fumaca(ponto, { tamanho: 0.12, cresce: 0.35, vida: 0.4, forca: 0.42, cor: POEIRA, vel: v.copy(rumo).multiplyScalar(0.8) });
    },
    bafo(ponto, rumo): void {
      fogo.fumaca(ponto, { tamanho: 0.07, cresce: 0.4, vida: 0.5 + r() * 0.3, forca: 0.1, cor: POEIRA, vel: v.copy(rumo).multiplyScalar(1.6) });
    },
    capsula(de): void {
      const c = capsulas[vez.capsula++ % QUANTOS.capsulas];
      if (!c) return;
      c.malha.position.copy(de);
      c.vel.set(r() - 0.5, -2, r() - 0.5);
      c.solta = c.malha.visible = true;
    },
    explosao(centro): void {
      const q = queimas[vez.queima++ % QUANTOS.queimas];
      if (q) {
        q.position.copy(centro).y -= 0.24;
        q.rotation.y = r() * 6;
        q.visible = true;
      }
      const meio = centro.clone().setY(centro.y + 0.9);
      fogo.explosao(meio, 4.6);
      fogo.destrocos(centro, 18);
      fogo.faiscas(meio, { quantas: 150, forca: 24, vida: 0.5, grossa: 0.022, peso: 0.5, cor: [26, 14, 5] });
      // Brasas que sobram no ar depois que o fogo acaba.
      fogo.faiscas(meio, { quantas: 90, forca: 5.5, vida: 2.1, grossa: 0.013, peso: 0.05, cor: [9, 3, 0.7] });
      for (let i = 0; i < 20; i++) {
        v.set(r() - 0.5, r() * 0.7 + 0.15, r() - 0.5);
        const p = meio.clone().addScaledVector(v, 1.5);
        fogo.fumaca(p, { tamanho: 0.8, cresce: 2.2 + r() * 1.6, vida: 3.4 + r() * 2.6, forca: 0.9, cor: ESCURA, vel: v.clone().multiplyScalar(2.4) });
      }
      // O anel de poeira que corre rente ao chão.
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        fogo.fumaca(centro, { tamanho: 0.4, cresce: 1.6, vida: 1.2 + r() * 0.6, forca: 0.4, cor: POEIRA, vel: v.set(Math.cos(a) * 5, 0.2, Math.sin(a) * 5) });
      }
    },
    passar(dt, piso): void {
      fogo.passar(dt, piso);
      for (const s of riscos) {
        if (!s.malha.visible) continue;
        // Um pedaço de luz que viaja, e não uma linha de ponta a ponta.
        s.foi += VELOCIDADE_RISCO * dt;
        const [cauda, ponta] = [Math.max(0, s.foi - COMPRIDO), Math.min(s.longe, s.foi)];
        s.malha.visible = cauda < s.longe;
        s.malha.scale.z = Math.max(0.01, ponta - cauda);
        s.malha.position.copy(s.de).addScaledVector(s.rumo, (cauda + ponta) / 2);
      }
      for (const c of capsulas) {
        if (!c.solta) continue;
        c.vel.y -= 9.8 * dt;
        c.malha.position.addScaledVector(c.vel, dt);
        c.malha.rotation.x += dt * 22;
        const chao = piso(c.malha.position.z) + 0.008;
        if (c.malha.position.y > chao) continue;
        c.malha.position.y = chao;
        c.vel.set(c.vel.x * 0.6, -c.vel.y * 0.32, c.vel.z * 0.6);
        if (c.vel.y < 0.3) {
          c.solta = false;
          c.malha.rotation.set(Math.PI / 2, 0, c.malha.rotation.y + vez.capsula);
        }
      }
    },
    limpar(): void {
      for (const m of soltos) m.visible = false;
      for (const c of capsulas) c.solta = false;
      fogo.limpar();
    },
  };
}

export const vetor = (p: Ponto): THREE.Vector3 => new THREE.Vector3(p.x, p.y, p.z);
