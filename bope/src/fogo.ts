import * as THREE from 'three';

/**
 * Fogo, fumaça, faísca e destroço. Hot path: mutates in place for per-frame speed.
 * Cada sistema é uma malha instanciada só: a cena inteira de uma explosão custa quatro desenhos.
 * As imagens vieram do fal.ai sobre fundo preto; o preto vira transparência no shader.
 */

const carregar = (arquivo: string): THREE.Texture => {
  const t = new THREE.TextureLoader().load(`./tex/${arquivo}.webp`);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** Soma a luz do fogo e cobre com a fumaça na mesma passada: cor já multiplicada, alfa só tapa o fundo. */
const MISTURA = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
} as const;

class Instancias {
  readonly malha: THREE.Mesh;
  private readonly atributos: Readonly<Record<string, THREE.InstancedBufferAttribute>>;
  constructor(readonly max: number, tamanhos: Readonly<Record<string, number>>, material: THREE.ShaderMaterial) {
    const plano = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(plano.getIndex());
    g.setAttribute('position', plano.getAttribute('position'));
    g.setAttribute('uv', plano.getAttribute('uv'));
    this.atributos = Object.fromEntries(Object.entries(tamanhos).map(([n, t]) => [n, new THREE.InstancedBufferAttribute(new Float32Array(max * t), t)]));
    for (const [n, a] of Object.entries(this.atributos)) g.setAttribute(n, a);
    g.instanceCount = 0;
    this.malha = new THREE.Mesh(g, material);
    this.malha.frustumCulled = false;
  }
  por(nome: string, i: number, ...v: number[]): void {
    const a = this.atributos[nome];
    a?.array.set(v, i * a.itemSize);
  }
  enviar(quantas: number): void {
    (this.malha.geometry as THREE.InstancedBufferGeometry).instanceCount = quantas;
    this.malha.visible = quantas > 0;
    for (const a of Object.values(this.atributos)) a.needsUpdate = true;
  }
}

const BILHETE = /* glsl */ `
attribute vec4 aLugar;
attribute vec4 aJeito;
varying vec2 vUv;
varying vec4 vJeito;
void main() {
  vUv = uv;
  vJeito = aJeito;
  vec4 centro = viewMatrix * vec4(aLugar.xyz, 1.0);
  float c = cos(aJeito.x), s = sin(aJeito.x);
  centro.xy += mat2(c, s, -s, c) * position.xy * aLugar.w;
  // Um pouco para a frente: a bola não aparece cortada pelo chão onde nasceu.
  centro.z += min(aLugar.w * 0.22, -centro.z * 0.3);
  gl_Position = projectionMatrix * centro;
}`;

// --- Explosão em folha de quadros ---------------------------------------------------------

const QUADROS = 36;
const VIDA_EXPLOSAO = 1.55;

function materialDaExplosao(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...MISTURA,
    uniforms: { uFolha: { value: carregar('explosao') } },
    vertexShader: BILHETE,
    fragmentShader: /* glsl */ `
uniform sampler2D uFolha;
varying vec2 vUv;
varying vec4 vJeito;
vec3 quadro(float n) {
  vec2 dentro = clamp(vUv, 0.004, 0.996);
  return texture2D(uFolha, (vec2(mod(n, 6.0), 5.0 - floor(n / 6.0)) + dentro) / 6.0).rgb;
}
void main() {
  float n = vJeito.y;
  vec3 c = mix(quadro(floor(n)), quadro(min(floor(n) + 1.0, ${(QUADROS - 1).toFixed(1)})), fract(n));
  c = max(c - 0.006, 0.0);
  float claro = max(c.r, max(c.g, c.b));
  vec2 borda = smoothstep(0.0, 0.08, vUv) * smoothstep(1.0, 0.92, vUv);
  float mascara = borda.x * borda.y;
  // Fogo muito acima do branco, para o brilho da câmera pegar; a fumaça fica na cor dela.
  vec3 cor = c * vec3(1.0, 0.86, 0.72) * (0.8 + 1.9 * smoothstep(0.2, 0.95, claro) + 7.0 * smoothstep(3.0, 0.0, vJeito.y));
  float cobre = smoothstep(0.004, 0.05, claro) * mascara * vJeito.z;
  gl_FragColor = vec4(cor * mascara * vJeito.z + vec3(0.05, 0.036, 0.026) * cobre * (1.0 - smoothstep(0.1, 0.4, claro)), cobre * 0.93);
}`,
  });
}

// --- Baforadas ----------------------------------------------------------------------------

function materialDaFumaca(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...MISTURA,
    uniforms: { uFolha: { value: carregar('fumaca') } },
    vertexShader: BILHETE.replace('void main() {', 'attribute vec3 aCor;\nvarying vec3 vCor;\nvoid main() {\n  vCor = aCor;'),
    fragmentShader: /* glsl */ `
uniform sampler2D uFolha;
varying vec2 vUv;
varying vec4 vJeito;
varying vec3 vCor;
void main() {
  vec2 celula = vec2(mod(vJeito.y, 2.0), floor(vJeito.y / 2.0));
  float t = texture2D(uFolha, (celula + clamp(vUv, 0.01, 0.99)) * 0.5).g;
  float a = smoothstep(0.02, 0.3, t) * vJeito.z;
  gl_FragColor = vec4(vCor * (0.35 + t * 1.6) * a, a);
}`,
  });
}

// --- Faíscas que riscam -------------------------------------------------------------------

function materialDaFaisca(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
attribute vec4 aLugar;
attribute vec4 aVel;
attribute vec3 aCor;
varying vec2 vUv;
varying vec3 vCor;
void main() {
  vUv = uv;
  vCor = aCor;
  vec4 a = viewMatrix * vec4(aLugar.xyz, 1.0);
  vec3 rastro = mat3(viewMatrix) * aVel.xyz * aVel.w;
  vec2 eixo = rastro.xy;
  float tam = length(eixo);
  eixo = tam > 1e-4 ? eixo / tam : vec2(1.0, 0.0);
  // Nunca mais fina que um pixel e pouco, senão de longe a faísca pisca.
  float grossa = max(aLugar.w, -a.z * 0.0016);
  a.xyz += rastro * (uv.x - 1.0);
  a.xy += vec2(-eixo.y, eixo.x) * position.y * grossa + eixo * position.x * grossa;
  gl_Position = projectionMatrix * a;
}`,
    fragmentShader: /* glsl */ `
varying vec2 vUv;
varying vec3 vCor;
void main() {
  float a = smoothstep(0.0, 0.8, vUv.x) * smoothstep(0.5, 0.1, abs(vUv.y - 0.5));
  gl_FragColor = vec4(vCor * a, a);
}`,
  });
}

interface Grao {
  readonly p: THREE.Vector3;
  readonly v: THREE.Vector3;
  vida: number;
  total: number;
  tamanho: number;
}
const novoGrao = (): Grao => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), vida: 0, total: 1, tamanho: 1 });

export interface FaiscasDe {
  readonly quantas: number;
  readonly forca: number;
  readonly vida: number;
  /** Direção do leque; sem ela, para todo lado. */
  readonly rumo?: THREE.Vector3;
  readonly abre?: number;
  readonly grossa?: number;
  readonly peso?: number;
  readonly cor?: readonly [number, number, number];
}
export interface FumacaDe {
  readonly tamanho: number;
  readonly cresce: number;
  readonly vida: number;
  readonly forca: number;
  readonly cor: readonly [number, number, number];
  readonly vel?: THREE.Vector3;
}

export interface Fogo {
  readonly grupo: THREE.Group;
  explosao(p: THREE.Vector3, tamanho: number): void;
  faiscas(p: THREE.Vector3, o: FaiscasDe): void;
  fumaca(p: THREE.Vector3, o: FumacaDe): void;
  destrocos(p: THREE.Vector3, quantos: number): void;
  passar(dt: number, piso: (z: number) => number): void;
  limpar(): void;
}

const MAX = { explosao: 6, fumaca: 90, faisca: 520, destroco: 40 } as const;
const COR_FAISCA = [14, 6.4, 2] as const;

export function criarFogo(): Fogo {
  const grupo = new THREE.Group();
  const camadas = {
    fumaca: new Instancias(MAX.fumaca, { aLugar: 4, aJeito: 4, aCor: 3 }, materialDaFumaca()),
    explosao: new Instancias(MAX.explosao, { aLugar: 4, aJeito: 4 }, materialDaExplosao()),
    faisca: new Instancias(MAX.faisca, { aLugar: 4, aVel: 4, aCor: 3 }, materialDaFaisca()),
  };
  Object.values(camadas).forEach((c, i) => {
    c.malha.renderOrder = 5 + i;
    grupo.add(c.malha);
  });
  // A névoa lê a profundidade do que está atrás: sem isto, o fogo sai partido onde a parede acaba.
  const fundo = materialDaExplosao();
  fundo.colorWrite = false;
  fundo.depthWrite = true;
  fundo.fragmentShader = fundo.fragmentShader.replace(/gl_FragColor = [^;]+;/, 'if (cobre < 0.8) discard;\n  gl_FragColor = vec4(1.0);');
  const profundidade = new THREE.Mesh(camadas.explosao.malha.geometry, fundo);
  profundidade.frustumCulled = false;
  profundidade.renderOrder = 9;
  grupo.add(profundidade);

  const destroco = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#2a2320', roughness: 0.95 }), MAX.destroco);
  destroco.frustumCulled = false;
  destroco.castShadow = true;
  grupo.add(destroco);

  const lista = <T>(n: number, criar: () => T): T[] => Array.from({ length: n }, criar);
  const bolas = lista(MAX.explosao, () => ({ ...novoGrao(), giro: 0 }));
  const nuvens = lista(MAX.fumaca, () => ({ ...novoGrao(), giro: 0, roda: 0, folha: 0, cresce: 0, forca: 0, cor: [1, 1, 1] as readonly [number, number, number] }));
  const riscos = lista(MAX.faisca, () => ({ ...novoGrao(), peso: 1, cor: COR_FAISCA as readonly [number, number, number] }));
  const pedras = lista(MAX.destroco, () => ({ ...novoGrao(), eixo: new THREE.Vector3(), angulo: 0 }));
  const vez = { bola: 0, nuvem: 0, risco: 0, pedra: 0 };
  const r = Math.random;
  const esfera = (v: THREE.Vector3): THREE.Vector3 => v.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const escala = new THREE.Vector3();

  return {
    grupo,
    explosao(p, tamanho): void {
      const b = bolas[vez.bola++ % MAX.explosao];
      if (!b) return;
      b.p.copy(p);
      Object.assign(b, { vida: VIDA_EXPLOSAO, total: VIDA_EXPLOSAO, tamanho, giro: (r() - 0.5) * 0.9 });
    },
    faiscas(p, o): void {
      for (let i = 0; i < o.quantas; i++) {
        const f = riscos[vez.risco++ % MAX.faisca];
        if (!f) return;
        esfera(f.v);
        if (o.rumo) f.v.multiplyScalar(o.abre ?? 0.6).add(o.rumo).normalize();
        f.v.multiplyScalar(o.forca * (0.35 + r() * 0.9));
        f.p.copy(p);
        f.total = f.vida = o.vida * (0.5 + r() * 0.9);
        f.tamanho = (o.grossa ?? 0.012) * (0.7 + r() * 0.6);
        f.peso = o.peso ?? 1;
        f.cor = o.cor ?? COR_FAISCA;
      }
    },
    fumaca(p, o): void {
      const n = nuvens[vez.nuvem++ % MAX.fumaca];
      if (!n) return;
      n.p.copy(p);
      if (o.vel) n.v.copy(o.vel);
      else n.v.set(0, 0.2, 0);
      Object.assign(n, { vida: o.vida, total: o.vida, tamanho: o.tamanho, cresce: o.cresce, forca: o.forca, cor: o.cor, giro: r() * 6.28, roda: (r() - 0.5) * 0.5, folha: Math.floor(r() * 4) });
    },
    destrocos(p, quantos): void {
      for (let i = 0; i < quantos; i++) {
        const d = pedras[vez.pedra++ % MAX.destroco];
        if (!d) return;
        d.p.copy(p);
        esfera(d.v).multiplyScalar(3 + r() * 6);
        d.v.y = Math.abs(d.v.y) + 3 + r() * 3;
        d.vida = d.total = 2.2 + r() * 1.6;
        d.tamanho = 0.02 + r() ** 2 * 0.09;
        esfera(d.eixo);
      }
    },
    passar(dt, piso): void {
      let n = 0;
      for (const b of bolas) {
        if (b.vida <= 0) continue;
        b.vida -= dt;
        const t = Math.min(1, 1 - b.vida / b.total);
        // O começo passa depressa, como na câmera: clarão em dois quadros, depois o fogo rola.
        camadas.explosao.por('aLugar', n, b.p.x, b.p.y + t * 0.5, b.p.z, b.tamanho * (0.92 + t * 0.35));
        camadas.explosao.por('aJeito', n++, b.giro, Math.min(QUADROS - 1.001, t ** 0.62 * (QUADROS - 1)), Math.min(1, (1 - t) * 4), 0);
      }
      camadas.explosao.enviar(n);

      n = 0;
      for (const f of nuvens) {
        if (f.vida <= 0) continue;
        f.vida -= dt;
        const t = Math.min(1, 1 - f.vida / f.total);
        f.v.multiplyScalar(Math.exp(-1.1 * dt));
        f.v.y += 0.22 * dt;
        f.p.addScaledVector(f.v, dt);
        f.giro += f.roda * dt;
        camadas.fumaca.por('aLugar', n, f.p.x, f.p.y, f.p.z, f.tamanho + f.cresce * (1 - (1 - t) ** 2));
        camadas.fumaca.por('aCor', n, ...f.cor);
        camadas.fumaca.por('aJeito', n++, f.giro, f.folha, f.forca * Math.min(1, t * 9) * (1 - t) ** 1.4, 0);
      }
      camadas.fumaca.enviar(n);

      n = 0;
      for (const f of riscos) {
        if (f.vida <= 0) continue;
        f.vida -= dt;
        f.v.multiplyScalar(Math.exp(-1.6 * dt));
        f.v.y -= 9.8 * f.peso * dt;
        f.p.addScaledVector(f.v, dt);
        const chao = piso(f.p.z) + 0.01;
        if (f.p.y < chao) {
          f.p.y = chao;
          f.v.set(f.v.x * 0.5, Math.abs(f.v.y) * 0.35, f.v.z * 0.5);
        }
        const brilho = Math.max(0, f.vida / f.total) ** 1.3;
        camadas.faisca.por('aLugar', n, f.p.x, f.p.y, f.p.z, f.tamanho);
        camadas.faisca.por('aVel', n, f.v.x, f.v.y, f.v.z, 0.028);
        camadas.faisca.por('aCor', n++, f.cor[0] * brilho, f.cor[1] * brilho * brilho, f.cor[2] * brilho ** 3);
      }
      camadas.faisca.enviar(n);

      n = 0;
      for (const d of pedras) {
        if (d.vida <= 0) continue;
        d.vida -= dt;
        d.v.y -= 9.8 * dt;
        d.p.addScaledVector(d.v, dt);
        const chao = piso(d.p.z) + d.tamanho * 0.6;
        if (d.p.y < chao) {
          d.p.y = chao;
          d.v.set(d.v.x * 0.45, Math.abs(d.v.y) * 0.28, d.v.z * 0.45);
        }
        d.angulo += dt * Math.min(16, d.v.length() * 3);
        destroco.setMatrixAt(n++, m.compose(d.p, q.setFromAxisAngle(d.eixo, d.angulo), escala.set(1, 0.6, 0.8).multiplyScalar(d.tamanho * Math.min(1, d.vida * 3))));
      }
      destroco.count = n;
      destroco.visible = n > 0;
      destroco.instanceMatrix.needsUpdate = true;
    },
    limpar(): void {
      for (const g of [...bolas, ...nuvens, ...riscos, ...pedras]) g.vida = 0;
    },
  };
}

/** Um clarão da folha de 2 x 2: cada tiro sorteia outro quadro e outro giro. */
export function criarClarao(): { readonly sprite: THREE.Sprite; sortear(tamanho: number, acaso: () => number): void } {
  const mapa = carregar('clarao');
  mapa.repeat.set(0.5, 0.5);
  const material = new THREE.SpriteMaterial({ map: mapa, color: new THREE.Color(7, 6, 5), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.visible = false;
  return {
    sprite,
    sortear(tamanho, acaso): void {
      const n = Math.floor(acaso() * 4);
      mapa.offset.set((n % 2) * 0.5, Math.floor(n / 2) * 0.5);
      material.rotation = acaso() * 6.28;
      sprite.scale.setScalar(tamanho * (0.8 + acaso() * 0.5));
    },
  };
}
