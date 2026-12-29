import * as THREE from 'three';
import { Spring, math } from 'easy-game-maker/3d';
import { MIRA, type FuzilNaMao } from './atores';
import { criarClarao } from './fogo';
import { TEMPO_RECARGA } from './logica';

/**
 * O movimento da arma na mão. Os tempos saíram de um vídeo de referência, medido quadro a quadro:
 * a mira entra em 0,2 s e sai em 0,23 s sem parar a rajada, o clarão vive dois quadros de 30 e as
 * cápsulas cruzam a tela girando, várias ao mesmo tempo. Hot path: mutates in place for per-frame speed.
 */

const ENTRAR = 1 / 0.2;
const SAIR = 1 / 0.23;
const VIDA_CLARAO = 0.066;
const VIDA_CAPSULA = 0.75;
const CAPSULAS = 12;

const QUADRIL = new THREE.Vector3(0.112, -0.3, -0.37);
const GIRO_QUADRIL = { x: 0.035, y: 0.085, z: -0.03 } as const;
const NA_MIRA = new THREE.Vector3(0, -MIRA.altura, -0.235 - MIRA.z);
const JANELA = new THREE.Vector3(0.035, 0.155, 0.02);

export interface Passada {
  readonly dt: number;
  readonly tempo: number;
  readonly mirando: boolean;
  /** Velocidade do corpo, em m/s, e se está correndo de fato. */
  readonly ritmo: number;
  readonly correndo: boolean;
  readonly giro: { readonly x: number; readonly y: number };
  /** Segundos que faltam de recarga; zero fora dela. */
  readonly recarga: number;
  /** 0 na mão, 1 fora da tela: a troca de arma. */
  readonly guardada: number;
}

export interface ArmaViva {
  /** De 0 (no quadril) a 1 (no olho), já suavizada. */
  readonly mira: number;
  readonly clarao: number;
  /** Metros andados, para o passo do som seguir o balanço. */
  readonly andado: number;
  tiro(acaso: () => number): void;
  /** Tranco de fora: explosão ou tiro levado. */
  tranco(forca: number, lado: number): void;
  passar(p: Passada, aoCair: () => void): void;
  reiniciar(): void;
}

export function criarArma(arma: FuzilNaMao, cena: THREE.Object3D, luz: THREE.PointLight): ArmaViva {
  const chama = criarClarao();
  arma.boca.add(chama.sprite);
  const latao = new THREE.MeshStandardMaterial({ color: '#c9924a', metalness: 1, roughness: 0.28 });
  const formato = new THREE.LatheGeometry([[0, -0.02], [0.0052, -0.02], [0.0052, -0.0185], [0.0044, -0.0175], [0.005, -0.016], [0.0048, 0.008], [0.0034, 0.012], [0.0034, 0.019], [0.0026, 0.019], [0.0026, 0.01]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
  const capsulas = Array.from({ length: CAPSULAS }, () => {
    const malha = new THREE.Mesh(formato, latao);
    malha.visible = false;
    cena.add(malha);
    return { malha, vel: new THREE.Vector3(), roda: new THREE.Vector3(), vida: 0 };
  });

  // Rigidez alta e pouco amortecimento: o coice bate em um quadro e volta em três.
  const mola = {
    tras: new Spring({ stiffness: 900, damping: 38 }),
    sobe: new Spring({ stiffness: 420, damping: 24 }),
    lado: new Spring({ stiffness: 380, damping: 20 }),
    torce: new Spring({ stiffness: 340, damping: 17 }),
    giroX: new Spring({ stiffness: 130, damping: 14 }),
    giroY: new Spring({ stiffness: 130, damping: 14 }),
    pesa: new Spring({ stiffness: 90, damping: 11 }),
  };
  let entrada = 0;
  let mira = 0;
  let clarao = 0;
  let andado = 0;
  let vez = 0;
  let antes: { x: number; y: number } | null = null;
  let ritmoAntes = 0;

  return {
    get mira() { return mira; },
    get clarao() { return clarao / VIDA_CLARAO; },
    get andado() { return andado; },
    tiro(acaso): void {
      const solto = math.lerp(1, 0.42, mira);
      mola.tras.impulse(math.lerp(1.9, 1.45, mira));
      mola.sobe.impulse((1.5 + acaso() * 0.7) * solto);
      mola.lado.impulse((acaso() - 0.42) * 1.7 * solto);
      mola.torce.impulse((acaso() - 0.5) * 3.4 * math.lerp(1, 0.55, mira));
      clarao = VIDA_CLARAO;
      chama.sortear(math.lerp(0.3, 0.2, mira), acaso);
      const c = capsulas[vez++ % CAPSULAS];
      if (!c) return;
      c.malha.position.copy(JANELA).applyMatrix4(arma.raiz.matrix);
      c.malha.rotation.set(acaso() * 0.6, acaso() * 0.6, -1.3 + acaso() * 0.5);
      c.vel.set(0.55 + acaso() * 0.45, 1.15 + acaso() * 0.5, -0.25 + acaso() * 0.35);
      c.roda.set(4 + acaso() * 10, acaso() * 8 - 4, -(9 + acaso() * 14));
      c.vida = VIDA_CAPSULA;
      c.malha.visible = true;
    },
    tranco(forca, lado): void {
      mola.sobe.impulse(forca * 2.4);
      mola.torce.impulse(forca * lado * 3.5);
      mola.pesa.impulse(-forca * 0.8);
    },
    passar({ dt, tempo, mirando, ritmo, correndo, giro, recarga, guardada }, aoCair): void {
      entrada = math.clamp(entrada + (mirando ? ENTRAR : -SAIR) * dt, 0, 1);
      mira = math.smoothstep(entrada);
      andado += ritmo * dt;
      antes ??= giro;
      const vira = Math.atan2(Math.sin(giro.y - antes.y), Math.cos(giro.y - antes.y));
      const segue = math.lerp(6, 1.8, mira);
      mola.giroX.impulse(vira * segue);
      mola.giroY.impulse((giro.x - antes.x) * segue);
      // Arrancar e parar pesam: a arma afunda e volta.
      mola.pesa.impulse(-(ritmo - ritmoAntes) * 0.05);
      antes = { ...giro };
      ritmoAntes = ritmo;
      const [tras, sobe, lado, torce] = [mola.tras.update(dt), mola.sobe.update(dt), mola.lado.update(dt), mola.torce.update(dt)];
      const [gx, gy, pesa] = [mola.giroX.update(dt), mola.giroY.update(dt), mola.pesa.update(dt)];

      const solto = 1 - mira * 0.88;
      const anda = Math.min(1, ritmo / 3) * (correndo ? 1.9 : 1);
      const passo = andado * (correndo ? 1.75 : 2.05);
      const corre = correndo ? 1 : 0;
      const meio = Math.sin(entrada * Math.PI);
      const cheia = recarga > 0 ? math.smoothstep(Math.min(1, (TEMPO_RECARGA - recarga) / 0.3, recarga / 0.28)) : 0;
      const bate = recarga > 0 ? Math.max(0, 1 - Math.abs(recarga - 0.95) * 9) + Math.max(0, 1 - Math.abs(recarga - 0.42) * 9) : 0;

      const { raiz } = arma;
      raiz.position.lerpVectors(QUADRIL, NA_MIRA, mira);
      raiz.position.x += (Math.cos(passo) * 0.0105 * anda + Math.sin(tempo * 0.9) * 0.0012 - gx * 0.055) * solto - corre * 0.02;
      raiz.position.y += (-Math.abs(Math.sin(passo)) * 0.013 * anda + Math.sin(tempo * 1.6) * 0.0022 - gy * 0.04 + pesa * 0.12) * solto - meio * 0.014 - cheia * 0.075 - corre * 0.02 + bate * 0.012 + sobe * 0.04;
      raiz.position.z += tras * 0.62 + meio * 0.012;
      raiz.rotation.set(
        GIRO_QUADRIL.x * (1 - mira) + sobe * 0.6 - gy * 0.3 * solto + cheia * 0.34 - corre * 0.2 + bate * 0.05,
        GIRO_QUADRIL.y * (1 - mira) + lado * 0.32 + gx * 0.42 * solto + corre * 0.4,
        GIRO_QUADRIL.z * (1 - mira) + torce * 0.24 + gx * 0.5 * solto - meio * 0.1 + Math.sin(passo) * 0.012 * anda * solto + cheia * 0.5 + corre * 0.12,
      );
      raiz.position.y -= guardada * 0.25;
      raiz.rotation.x -= guardada * 0.4;
      raiz.rotation.z += guardada * 0.35;
      raiz.updateMatrix();

      clarao = Math.max(0, clarao - dt);
      chama.sprite.visible = clarao > 0;
      luz.intensity = (clarao / VIDA_CLARAO) * 3.2;

      for (const c of capsulas) {
        if (c.vida <= 0) continue;
        c.vida -= dt;
        c.vel.y -= 3.4 * dt;
        c.malha.position.addScaledVector(c.vel, dt);
        c.malha.rotation.x += c.roda.x * dt;
        c.malha.rotation.y += c.roda.y * dt;
        c.malha.rotation.z += c.roda.z * dt;
        if (c.vida > 0) continue;
        c.malha.visible = false;
        aoCair();
      }
    },
    reiniciar(): void {
      [entrada, mira, clarao, andado, ritmoAntes, antes] = [0, 0, 0, 0, 0, null];
      for (const c of capsulas) {
        c.vida = 0;
        c.malha.visible = false;
      }
    },
  };
}
