import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { models, type LoadedModel } from 'easy-game-maker/3d';
import type { Inimigo } from './logica';
import type { Fase } from './niveis';

/** Uma malha com as três aparências das fases: cor lisa, relevo sem foto e foto completa. */
interface Vestida {
  readonly malha: THREE.Mesh;
  readonly liso: THREE.Material;
  readonly camadas: THREE.Material;
  readonly foto: THREE.Material;
}

export function vestir(raiz: THREE.Object3D, cor: string, brilho: number): Vestida[] {
  const lista: Vestida[] = [];
  raiz.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial)) return;
    const foto = o.material;
    foto.envMapIntensity = brilho;
    if (foto.map) foto.map.anisotropy = 8;
    const camadas = foto.clone();
    camadas.map = null;
    camadas.color.set(cor);
    lista.push({ malha: o, foto, camadas, liso: new THREE.MeshStandardMaterial({ color: cor, roughness: 0.8 }) });
    o.frustumCulled = false;
  });
  return lista;
}

export const trocar = (lista: readonly Vestida[], fase: Fase): void => {
  for (const v of lista) v.malha.material = v[fase.acabamento];
};

export const caixote = (tamanho: [number, number, number], lugar: [number, number, number], cor: string): THREE.Mesh => models.box(tamanho, { color: cor, position: lugar });

// --- Inimigo ------------------------------------------------------------------------------

export interface Boneco {
  readonly raiz: THREE.Group;
  /** De onde sai o clarão do tiro. */
  readonly boca: THREE.Object3D;
  fase(f: Fase): void;
  mostrar(i: Inimigo, dt: number): void;
  /** Golpeado de perto: a próxima queda pula o cambaleio, que à queima-roupa parece demora. */
  cairLogo(): void;
  reiniciar(): void;
}

const MOMENTO_DE_MIRA = 0.35;
/** Segundos de cada clipe de queda antes de o quadril começar a descer. */
const CAMBALEIO = { cair: 1.05, cair2: 0.3 } as const;
/** O corpo sai do fal.ai olhando para +z depois do esqueleto. */
const GIRO_DO_CORPO = 0;

/** `porte` é o tamanho em relação aos comuns: o corpo do chefão já vem maior, mas a arma e o rascunho não. */
export function criarBoneco(corpo: LoadedModel, arma: LoadedModel, porte = 1): Boneco {
  const raiz = new THREE.Group();
  const real = SkeletonUtils.clone(corpo.scene);
  real.rotation.y = GIRO_DO_CORPO;
  models.castShadows(real);
  const fuzil = arma.scene.clone(true);
  models.castShadows(fuzil);
  fuzil.scale.setScalar(0.88 * porte ** 2);
  const mao = new THREE.Group();
  mao.add(fuzil);
  fuzil.position.set(0, 0.02, 0.17);
  const boca = new THREE.Object3D();
  boca.position.set(0, 0.1, 0.62);
  mao.add(boca);

  const rascunho = new THREE.Group();
  rascunho.add(
    caixote([0.42, 0.62, 0.24], [0, 1.18, 0], '#7a6f58'),
    caixote([0.22, 0.26, 0.24], [0, 1.64, 0], '#3c3f42'),
    caixote([0.36, 0.86, 0.2], [0, 0.44, 0], '#3f4247'),
    caixote([0.08, 0.1, 0.8], [0.12, 1.32, 0.35], '#26282a'),
  );
  rascunho.scale.setScalar(porte);
  raiz.add(real, mao, rascunho);

  const roupas = [...vestir(real, '#6d6650', 1), ...vestir(fuzil, '#4a4038', 1)];
  const mixer = new THREE.AnimationMixer(real);
  const clipe = (nome: string): THREE.AnimationAction => {
    const achado = corpo.animations.find((a) => a.name === nome);
    if (!achado) throw new Error(`animação ausente: ${nome}`);
    return mixer.clipAction(achado);
  };
  const acoes = { correr: clipe('correr'), mirar: clipe('andar'), atingido: clipe('atingido'), cair: clipe('cair'), cair2: clipe('cair2') };
  for (const a of [acoes.cair, acoes.cair2]) {
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
  }
  acoes.correr.timeScale = 0.92;
  // Os clipes começam com o corpo ainda de pé: adiantados, a queda responde ao tiro.
  acoes.cair.timeScale = 1.7;
  acoes.cair2.timeScale = 1.35;
  let atual: THREE.AnimationAction | null = null;
  let logo = false;
  const ossos = { d: real.getObjectByName('RightHand'), e: real.getObjectByName('LeftHand') };
  const [md, me] = [new THREE.Vector3(), new THREE.Vector3()];

  function tocar(proxima: THREE.AnimationAction, transicao: number, inicio = 0): void {
    if (atual === proxima) return;
    proxima.reset().setEffectiveWeight(1).play();
    proxima.time = inicio;
    if (atual) proxima.crossFadeFrom(atual, transicao, false);
    atual = proxima;
  }

  return {
    raiz,
    boca,
    fase(f): void {
      real.visible = mao.visible = f.detalhe;
      rascunho.visible = !f.detalhe;
      trocar(roupas, f);
    },
    mostrar(i, dt): void {
      raiz.position.set(i.pos.x, i.pos.y, i.pos.z);
      raiz.rotation.y = i.giro;
      if (i.estado === 'morto') tocar(i.id % 2 ? acoes.cair : acoes.cair2, logo ? 0.14 : 0.08, logo ? CAMBALEIO[i.id % 2 ? 'cair' : 'cair2'] : 0);
      else tocar(acoes[i.estado], i.estado === 'atingido' ? 0.05 : 0.18);
      if (i.estado === 'mirar') {
        // Parado com o fuzil no ombro: o passo de tiro congelado, com o corpo respirando.
        acoes.mirar.timeScale = 0;
        acoes.mirar.time = MOMENTO_DE_MIRA + Math.sin(i.tempo * 1.7) * 0.03;
      }
      mixer.update(dt);
      rascunho.rotation.x = i.estado === 'morto' ? Math.max(-Math.PI / 2, -i.tempo * 4) : 0;
      if (!ossos.d || !ossos.e) return;
      raiz.updateMatrixWorld(true);
      raiz.worldToLocal(ossos.d.getWorldPosition(md));
      raiz.worldToLocal(ossos.e.getWorldPosition(me));
      mao.position.copy(md);
      // Mirando, o cano aponta para o alvo e não para a mão da frente, que fica um pouco mais alta.
      if (i.estado === 'mirar') mao.rotation.set(0, 0, 0);
      else if (i.estado !== 'morto' || i.tempo < 0.25) mao.lookAt(raiz.localToWorld(me));
    },
    cairLogo(): void {
      logo = true;
    },
    reiniciar(): void {
      logo = false;
      mixer.stopAllAction();
      atual = null;
    },
  };
}

// --- Fuzil do jogador ---------------------------------------------------------------------

export interface FuzilNaMao {
  readonly raiz: THREE.Group;
  readonly boca: THREE.Object3D;
  fase(f: Fase): void;
}

/** Medidas no modelo, em metros: cano para -z, mira no topo. */
export const MIRA = { altura: 0.236, z: 0.036 } as const;

/** A lente veio do fal.ai como uma tampa opaca: tira os triângulos do miolo para ver através dela. */
function furarMira(raiz: THREE.Object3D): void {
  const [x, y, raio] = [-0.077, 0.274, 0.0245];
  const p = new THREE.Vector3();
  raiz.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry as THREE.BufferGeometry;
    const pos = g.getAttribute('position');
    const indice = g.getIndex();
    if (!indice) return;
    o.updateMatrix();
    const fica: number[] = [];
    for (let i = 0; i < indice.count; i += 3) {
      const trio = [indice.getX(i), indice.getX(i + 1), indice.getX(i + 2)];
      const centro = new THREE.Vector3();
      for (const v of trio) centro.addScaledVector(p.fromBufferAttribute(pos, v).applyMatrix4(o.matrix), 1 / 3);
      if (Math.hypot(centro.x - x, centro.y - y) > raio || Math.abs(centro.z) > 0.12) fica.push(...trio);
    }
    g.setIndex(fica);
  });
}

export function criarFuzil(modelo: LoadedModel): FuzilNaMao {
  const raiz = new THREE.Group();
  const real = modelo.scene;
  real.scale.setScalar(0.86);
  real.rotation.y = Math.PI;
  real.position.x = -0.0663;
  furarMira(real);
  const roupas = vestir(real, '#3a3d40', 1.1);
  for (const { foto } of roupas) {
    // O modelo chega quase preto e espelhado: clareia para areia queimada e tira o brilho de verniz.
    if (!(foto instanceof THREE.MeshStandardMaterial)) continue;
    foto.color.setRGB(2.5, 2.15, 1.65);
    foto.roughness = 1.35;
  }
  const rascunho = new THREE.Group();
  rascunho.add(
    caixote([0.05, 0.1, 0.5], [0, 0.13, 0.02], '#3a3d40'),
    caixote([0.024, 0.024, 0.2], [0, 0.15, -0.33], '#2a2c2e'),
    caixote([0.035, 0.2, 0.07], [0, 0, -0.02], '#2a2c2e'),
    caixote([0.045, 0.09, 0.2], [0, 0.12, 0.33], '#3a3d40'),
    caixote([0.03, 0.03, 0.05], [0, 0.194, 0.03], '#1d1f20'),
    caixote([0.08, 0.08, 0.4], [0.02, -0.06, 0.25], '#22262a'),
    caixote([0.08, 0.08, 0.4], [-0.05, 0, 0.02], '#22262a'),
  );
  const boca = new THREE.Object3D();
  boca.position.set(0, 0.144, -0.44);
  const ponto = new THREE.Mesh(new THREE.CircleGeometry(0.0017, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 0.6, 0.3), toneMapped: false }));
  ponto.position.set(0, MIRA.altura, MIRA.z);
  const vidro = new THREE.Mesh(new THREE.CircleGeometry(0.022, 32), new THREE.MeshBasicMaterial({ color: '#9fc4d8', transparent: true, opacity: 0.06, depthWrite: false }));
  vidro.position.copy(ponto.position).z += 0.001;
  // O recorte da lente deixa a borda serrilhada: um aro limpo por cima resolve.
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.0225, 0.0034, 12, 56), new THREE.MeshStandardMaterial({ color: '#0d0e0f', roughness: 0.6, metalness: 0.4 }));
  aro.position.copy(ponto.position);
  aro.scale.z = 3;
  raiz.add(real, rascunho, boca, ponto, vidro, aro);
  return {
    raiz,
    boca,
    fase(f): void {
      real.visible = f.detalhe;
      rascunho.visible = !f.detalhe;
      trocar(roupas, f);
    },
  };
}
