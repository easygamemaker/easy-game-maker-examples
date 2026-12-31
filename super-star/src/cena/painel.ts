/** O painel eletrônico: um anel de LED em volta do campo, com um anúncio por vez. Marcas inventadas. */
import * as THREE from 'three';
import { NUCLEO } from './sol.ts';

const ANUNCIOS: readonly { texto: string; fundo: string; letra: string }[] = [
  { texto: 'CAFÉ DO MORRO', fundo: '#12b5b0', letra: '#ffffff' }, { texto: 'EGM PLAY', fundo: '#c4122f', letra: '#ffffff' }, { texto: 'SUPER STAR FOOTBALL', fundo: '#0a1620', letra: '#ffd23f' },
  { texto: 'GUARANÁ TUPÃ', fundo: '#0f7a3d', letra: '#fff3c4' }, { texto: 'PADARIA LUA', fundo: '#16337a', letra: '#ffffff' }, { texto: 'VOA BRASILIS', fundo: '#f0eee6', letra: '#0a3a5c' },
];
const N = ANUNCIOS.length, W = 768, H = 96, FICA = 7, TROCA = 0.7;
/** Raio do anel do painel em volta do núcleo do estádio. */
export const R_PAINEL = 12;
const VOLTA = 4 * (NUCLEO.x + NUCLEO.z) + 2 * Math.PI * R_PAINEL;
/** Tamanho de uma repetição do anúncio, em metros: cabe um número inteiro na volta, para não haver emenda. */
const LADRILHO = VOLTA / Math.round(VOLTA / 7.4);
export class Painel {
  readonly material: THREE.MeshBasicMaterial;
  /** Cor média do anúncio, que ilumina a grama ao lado. */
  readonly brilho = { value: new THREE.Color() };
  private readonly u = { uDe: { value: 0 }, uPara: { value: 1 }, uTroca: { value: 0 }, uCorre: { value: 0 } }; private t = 0; private readonly fundos = ANUNCIOS.map((a) => new THREE.Color(a.fundo));
  private readonly tela = document.createElement('canvas'); private readonly letreiro: THREE.CanvasTexture;
  /** Desenha os anúncios. Chamar de novo quando a letra do jogo terminar de chegar. */
  escrever(): void {
    const x = this.tela.getContext('2d')!; x.textAlign = 'center'; x.textBaseline = 'middle'; ANUNCIOS.forEach((a, i) => { x.fillStyle = a.fundo; x.fillRect(0, i * H, W, H); x.fillStyle = a.letra; x.font = '400 72px Anton, "Arial Narrow", sans-serif'; x.fillText(a.texto, W / 2, i * H + H / 2 + 5, W - 150); x.beginPath(); x.arc(40, i * H + H / 2, 13, 0, 7); x.fill(); });
    this.letreiro.needsUpdate = true;
  }
  constructor() {
    this.tela.width = W; this.tela.height = H * N; const t = this.letreiro = new THREE.CanvasTexture(this.tela); this.escrever(); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.material = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
    this.material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uDe, uPara, uTroca, uCorre;
vec4 linha(float i, vec2 q) { return texture2D(map, vec2(q.x, 1.0 - (i + 1.0 - clamp(q.y, 0.03, 0.97)) / ${N}.0)); }`).replace('#include <map_pars_fragment>', '').replace('uniform float uDe', '#ifdef USE_MAP\nuniform sampler2D map;\n#endif\nuniform float uDe').replace('#include <map_fragment>', `
  vec2 q = vec2(vMapUv.x / ${LADRILHO.toFixed(5)} + uCorre, vMapUv.y); float sobe = q.y + uTroca; vec4 luz = sobe < 1.0 ? linha(uDe, vec2(q.x, sobe)) : linha(uPara, vec2(q.x, sobe - 1.0));
  // De perto aparecem os pontos do LED.
  vec2 g = vec2(vMapUv.x, vMapUv.y * 0.95) / 0.03; float perto = 1.0 - smoothstep(0.12, 0.4, max(fwidth(g.x), fwidth(g.y))); vec2 f = fract(g) - 0.5; float ponto = 1.0 - smoothstep(0.28, 0.5, length(f));
  diffuseColor.rgb *= luz.rgb * mix(0.92, 0.35 + 1.25 * ponto, perto);`);
    };
    this.passar(0);
  }
  passar(dt: number): void {
    this.t += dt; const ciclo = this.t / FICA, i = Math.floor(ciclo) % N, resta = (1 - (ciclo % 1)) * FICA, f = Math.max(0, 1 - resta / TROCA), k = f * f * (3 - 2 * f);
    this.u.uDe.value = i; this.u.uPara.value = (i + 1) % N; this.u.uTroca.value = k; this.u.uCorre.value = -this.t * 0.012; this.brilho.value.copy(this.fundos[i]!).lerp(this.fundos[(i + 1) % N]!, k);
  }
}
