/**
 * A pose comum: braços em T com a palma para baixo, pernas retas, pés para +Z.
 * Toda captura é gravada como giro em relação a ela, e todo atleta sabe voltar dela para o seu
 * próprio esqueleto. Usado pelo jogo e pelas ferramentas que gravam os movimentos.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';

/** Ordem dos ossos no arquivo de movimentos: nome e índice do pai. O pai vem sempre antes. */
export const OSSOS: ReadonlyArray<readonly [string, number]> = [
  ['quadril', -1], ['coluna1', 0], ['coluna2', 1], ['coluna3', 2], ['pescoco', 3], ['cabeca', 4],
  ['ombroE', 3], ['bracoE', 6], ['antebracoE', 7], ['maoE', 8],
  ['ombroD', 3], ['bracoD', 10], ['antebracoD', 11], ['maoD', 12],
  ['coxaE', 0], ['canelaE', 14], ['peE', 15], ['dedosE', 16],
  ['coxaD', 0], ['canelaD', 18], ['peD', 19], ['dedosD', 20],
];
export const NOSSOS = OSSOS.length;
export const O = Object.fromEntries(OSSOS.map(([n], i) => [n, i])) as Record<string, number>;

export type Pontos = Record<string, Vector3>;
export type Palmas = Partial<Record<'E' | 'D', Vector3>>;

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const BAIXO = new Vector3(0, -1, 0);

/** Base ortonormal com o osso apontando para `dir` e a dobra para `lado`. */
function base(dir: Vector3, lado: Vector3): Quaternion {
  const a = dir.clone().normalize();
  const c = a.clone().cross(lado).normalize();
  const b = c.clone().cross(a);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(a, b, c));
}

const ponto = (p: Pontos, k: string): Vector3 => {
  const v = p[k];
  if (!v) throw new Error(`Falta o osso ${k} no esqueleto`);
  return v;
};

/** Rotação que leva a pose de repouso de um esqueleto até a pose comum, osso por osso. */
export function alinhar(p: Pontos, palma: Palmas | null): Quaternion[] {
  const giro = OSSOS.map(() => new Quaternion());
  const por = (n: string, q: Quaternion): void => { giro[O[n]!] = q; };
  for (const [s, sinal] of [['E', 1], ['D', -1]] as const) {
    const sai = X.clone().multiplyScalar(sinal);
    const braco = ponto(p, 'antebraco' + s).clone().sub(ponto(p, 'braco' + s)).normalize();
    const ante = ponto(p, 'mao' + s).clone().sub(ponto(p, 'antebraco' + s)).normalize();
    const dobra = ante.clone().addScaledVector(braco, -ante.dot(braco));
    let gAnte: Quaternion;
    if (dobra.length() > 0.12) {
      // O cotovelo já vem dobrado no repouso: a dobra diz para onde é a frente do braço.
      const eixo = braco.clone().cross(ante);
      por('braco' + s, base(sai, Z).multiply(base(braco, dobra).invert()));
      gAnte = base(sai, Z).multiply(base(ante, eixo.cross(ante)).invert());
    } else {
      por('braco' + s, new Quaternion().setFromUnitVectors(braco, sai));
      gAnte = new Quaternion().setFromUnitVectors(ante, sai);
    }
    por('antebraco' + s, gAnte);
    const ponta = p['ponta' + s];
    const mao = ponta ? ponta.clone().sub(ponto(p, 'mao' + s)) : ante;
    const face = palma?.[s];
    por('mao' + s, face ? base(sai, BAIXO).multiply(base(mao, face).invert()) : gAnte.clone());

    const pe = ponto(p, 'dedos' + s).clone().sub(ponto(p, 'pe' + s)).setY(0).normalize();
    const desvio = Math.atan2(pe.x, pe.z);
    const reta = (de: string, ate: string, parte: number): Quaternion => base(BAIXO, Z).multiply(
      base(ponto(p, ate).clone().sub(ponto(p, de)), new Vector3(Math.sin(desvio * parte), 0, Math.cos(desvio * parte))).invert(),
    );
    por('coxa' + s, reta('coxa' + s, 'canela' + s, 0.5));
    por('canela' + s, reta('canela' + s, 'pe' + s, 0.8));
    por('pe' + s, new Quaternion().setFromAxisAngle(Y, -desvio));
    por('dedos' + s, new Quaternion().setFromAxisAngle(Y, -desvio));
  }
  return giro;
}
