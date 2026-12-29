import * as THREE from 'three';
import { Spring, math, type LoadedModel } from 'easy-game-maker/3d';
import { caixote, trocar, vestir } from './atores';
import { CADENCIA_FACA, type Faca } from './faca';
import type { Fase } from './niveis';

/**
 * A mão com a faca. Os dois cortes são poses no tempo ligadas por uma curva suave: a mão arma, cruza
 * a tela em um décimo de segundo com o fio à frente e volta devagar. Hot path: mutates in place for per-frame speed.
 */

/** Segundos, lugar da mão, lugar do cotovelo (sempre fora da tela) e giro do punho. A lâmina segue o antebraço. */
type Pose = readonly [t: number, x: number, y: number, z: number, cx: number, cy: number, cz: number, punho: number];

const CANAIS = 7;
const REPOUSO = [0.17, -0.175, -0.43, 0.34, -0.36, -0.06, -0.12] as const;
const DA_DIREITA: readonly Pose[] = [
  [0, ...REPOUSO],
  [0.075, 0.27, -0.045, -0.42, 0.2, -0.5, -0.18, -0.5],
  [0.13, 0.05, -0.065, -0.56, 0.24, -0.4, -0.2, -1.05],
  [0.19, -0.18, -0.17, -0.47, 0.22, -0.37, -0.3, -1.3],
  [0.27, -0.22, -0.25, -0.42, 0.2, -0.42, -0.28, -1.05],
  [CADENCIA_FACA, ...REPOUSO],
];
const DA_ESQUERDA: readonly Pose[] = [
  [0, ...REPOUSO],
  [0.075, -0.1, -0.125, -0.43, 0.29, -0.35, -0.3, 0.5],
  [0.13, 0.06, -0.075, -0.56, 0.28, -0.42, -0.2, 0.95],
  [0.19, 0.29, -0.1, -0.48, 0.15, -0.46, -0.14, 1.1],
  [0.27, 0.34, -0.17, -0.42, 0.22, -0.46, -0.1, 0.7],
  [CADENCIA_FACA, ...REPOUSO],
];

/** Base e ponta da lâmina na mão, e em que trecho do golpe ela deixa rastro. */
const LAMINA = { base: new THREE.Vector3(-0.02, 0.008, -0.12), ponta: new THREE.Vector3(-0.02, 0.012, -0.258) } as const;
const RASTRO = { de: 0.08, ate: 0.2, dura: 0.055, pontos: 14, forca: 0.3 } as const;

/** O ar cortado: uma fita entre as posições recentes da lâmina, que se apaga em três quadros. */
function criarRastro(raiz: THREE.Object3D): { readonly malha: THREE.Mesh; passar(poses: readonly Pose[], t: number): void } {
  const n = RASTRO.pontos;
  const [lugares, forcas] = [new Float32Array(n * 6), new Float32Array(n * 8)];
  const forma = new THREE.BufferGeometry();
  forma.setAttribute('position', new THREE.BufferAttribute(lugares, 3));
  forma.setAttribute('color', new THREE.BufferAttribute(forcas, 4));
  forma.setIndex(Array.from({ length: n - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const malha = new THREE.Mesh(forma, new THREE.MeshBasicMaterial({ color: '#dfe6ee', vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  malha.frustumCulled = false;
  // Até o primeiro golpe a fita fica visível e vazia, para a placa prepará-la antes da luta.
  let usada = false;
  const guia = new THREE.Object3D();
  const [canais, p, alvo] = [[] as number[], new THREE.Vector3(), new THREE.Vector3()];
  return {
    malha,
    passar(poses, t): void {
      const passando = raiz.visible && t > RASTRO.de && t < RASTRO.ate + RASTRO.dura;
      usada ||= passando;
      malha.visible = passando || !usada;
      if (!passando) return;
      for (let i = 0; i < n; i++) {
        const idade = i / (n - 1);
        poseEm(poses, math.clamp(t - idade * RASTRO.dura, RASTRO.de, RASTRO.ate), canais);
        assentar(guia, canais, alvo);
        p.copy(LAMINA.base).applyMatrix4(guia.matrix).toArray(lugares, i * 6);
        p.copy(LAMINA.ponta).applyMatrix4(guia.matrix).toArray(lugares, i * 6 + 3);
        const forca = (1 - idade) * RASTRO.forca;
        for (const [k, a] of [[0, forca * 0.15], [1, forca]] as const) forcas.set([1, 1, 1, a], i * 8 + k * 4);
      }
      for (const nome of ['position', 'color']) forma.getAttribute(nome).needsUpdate = true;
    },
  };
}

const CIMA = new THREE.Vector3(0, 1, 0);
const olhar = new THREE.Matrix4();
/** Põe a mão no lugar com o eixo z voltado para o cotovelo: a lâmina, para -z, continua a linha do antebraço. */
function assentar(o: THREE.Object3D, [x = 0, y = 0, z = 0, cx = 0, cy = 0, cz = 0, punho = 0]: readonly number[], cotovelo: THREE.Vector3): void {
  o.position.set(x, y, z);
  o.quaternion.setFromRotationMatrix(olhar.lookAt(cotovelo.set(cx, cy, cz), o.position, CIMA));
  o.rotateZ(punho);
  o.updateMatrix();
}

/** Passa por todas as poses sem parar em nenhuma: cúbica com a inclinação média dos vizinhos. */
function poseEm(poses: readonly Pose[], t: number, saida: number[]): void {
  const n = Math.max(1, poses.findIndex((p) => p[0] >= t));
  const [a, b] = [poses[n - 1] as Pose, poses[n] as Pose];
  const [antes, depois] = [poses[n - 2], poses[n + 1]];
  const passo = b[0] - a[0];
  const u = math.clamp((t - a[0]) / passo, 0, 1);
  const [u2, u3] = [u * u, u * u * u];
  for (let c = 1; c <= CANAIS; c++) {
    const [va, vb] = [a[c] as number, b[c] as number];
    const ma = antes ? (vb - (antes[c] as number)) / (b[0] - antes[0]) : 0;
    const mb = depois ? ((depois[c] as number) - va) / (depois[0] - a[0]) : 0;
    saida[c - 1] = (2 * u3 - 3 * u2 + 1) * va + (u3 - 2 * u2 + u) * passo * ma + (3 * u2 - 2 * u3) * vb + (u3 - u2) * passo * mb;
  }
}

export interface PassadaDaFaca {
  readonly dt: number;
  readonly tempo: number;
  readonly visivel: boolean;
  readonly guardada: number;
  readonly ritmo: number;
  readonly andado: number;
  readonly correndo: boolean;
  readonly giro: { readonly x: number; readonly y: number };
  readonly golpe: Faca;
}

export interface FacaViva {
  readonly raiz: THREE.Group;
  readonly rastro: THREE.Object3D;
  fase(f: Fase): void;
  /** A lâmina encontrou alguma coisa: a mão sente. */
  bateu(): void;
  passar(p: PassadaDaFaca): void;
  reiniciar(): void;
}

export function criarFacaViva(modelo: LoadedModel): FacaViva {
  const raiz = new THREE.Group();
  raiz.visible = false;
  const real = modelo.scene;
  // Do cabo da manga à ponta da lâmina são 52 cm, com a mão na origem.
  real.scale.setScalar(0.52);
  real.rotation.y = Math.PI;
  const roupas = vestir(real, '#33363a', 1.1);
  for (const { foto } of roupas) {
    if (!(foto instanceof THREE.MeshStandardMaterial)) continue;
    foto.color.setRGB(2.3, 2.15, 1.95);
    foto.roughness = 1.2;
  }
  // A manga do modelo acaba no meio do braço: um tubo do mesmo pano segue até o cotovelo.
  const manga = new THREE.Mesh(new THREE.CylinderGeometry(0.069, 0.085, 0.4, 28, 1, true), new THREE.MeshStandardMaterial({ color: '#16181b', roughness: 1 }));
  manga.rotation.x = -Math.PI / 2;
  manga.position.set(0.004, 0, 0.44);
  const rascunho = new THREE.Group();
  rascunho.add(
    caixote([0.006, 0.032, 0.17], [0, 0.01, -0.15], '#8d9296'),
    caixote([0.012, 0.07, 0.012], [0, 0.01, -0.06], '#2a2c2e'),
    caixote([0.075, 0.095, 0.1], [0, 0, 0], '#22262a'),
    caixote([0.085, 0.085, 0.3], [0, 0, 0.2], '#2c3034'),
  );
  raiz.add(real, manga, rascunho);
  raiz.traverse((o) => {
    o.frustumCulled = false;
  });

  const mola = {
    x: new Spring({ stiffness: 130, damping: 14 }),
    y: new Spring({ stiffness: 130, damping: 14 }),
    pesa: new Spring({ stiffness: 90, damping: 11 }),
    bate: new Spring({ stiffness: 520, damping: 22 }),
  };
  const cotovelo = new THREE.Vector3();
  const vivo: number[] = [];
  const rastro = criarRastro(raiz);
  const pose: number[] = [...REPOUSO];
  let corrida = 0;
  let ritmoAntes = 0;
  let antes: { x: number; y: number } | null = null;

  return {
    raiz,
    rastro: rastro.malha,
    fase(f): void {
      real.visible = manga.visible = f.detalhe;
      rascunho.visible = !f.detalhe;
      trocar(roupas, f);
    },
    bateu(): void {
      mola.bate.impulse(1.6);
    },
    passar({ dt, tempo, visivel, guardada, ritmo, andado, correndo, giro, golpe }): void {
      raiz.visible = visivel;
      antes ??= giro;
      mola.x.impulse(Math.atan2(Math.sin(giro.y - antes.y), Math.cos(giro.y - antes.y)) * 5);
      mola.y.impulse((giro.x - antes.x) * 5);
      mola.pesa.impulse(-(ritmo - ritmoAntes) * 0.05);
      antes = { ...giro };
      ritmoAntes = ritmo;
      const [gx, gy, pesa, bate] = [mola.x.update(dt), mola.y.update(dt), mola.pesa.update(dt), mola.bate.update(dt)];
      const cortando = golpe.golpe < CADENCIA_FACA;
      if (cortando) poseEm(golpe.lado === 1 ? DA_DIREITA : DA_ESQUERDA, golpe.golpe, pose);
      else for (let c = 0; c < CANAIS; c++) pose[c] = REPOUSO[c] as number;
      const [x = 0, y = 0, z = 0, cx = 0, cy = 0, cz = 0, punho = 0] = pose;

      corrida = math.damp(corrida, correndo && !cortando ? 1 : 0, 10, dt);
      const calmo = cortando ? 0.25 : 1;
      const anda = Math.min(1, ritmo / 3) * calmo;
      const passo = andado * math.lerp(2.05, 1.75, corrida);
      const braco = Math.sin(passo) * corrida;
      vivo[0] = x + (Math.cos(passo) * 0.012 * anda + Math.sin(tempo * 0.9) * 0.002) * (1 + corrida * 0.6) - gx * 0.05 + bate * 0.02 * golpe.lado;
      vivo[1] = y - Math.abs(Math.sin(passo)) * 0.014 * anda + Math.sin(tempo * 1.6) * 0.003 * calmo - gy * 0.04 + pesa * 0.12 + braco * 0.045 + corrida * 0.02 - guardada * 0.27;
      vivo[2] = z + bate * 0.03 + braco * 0.05 + corrida * 0.04;
      vivo[3] = cx - gx * 0.02;
      vivo[4] = cy + pesa * 0.05 - guardada * 0.1;
      vivo[5] = cz;
      vivo[6] = punho + gx * 0.4 + Math.sin(passo) * 0.02 * anda;
      assentar(raiz, vivo, cotovelo);
      rastro.passar(golpe.lado === 1 ? DA_DIREITA : DA_ESQUERDA, golpe.golpe);
    },
    reiniciar(): void {
      [corrida, ritmoAntes, antes] = [0, 0, null];
      raiz.visible = rastro.malha.visible = false;
    },
  };
}
