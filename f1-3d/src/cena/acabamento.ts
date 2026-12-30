/**
 * Acabamento de filme com borrão de movimento. O borrão compara onde cada ponto do mundo estava no quadro anterior;
 * os carros gravam alfa 0 e ficam nítidos. Hot path: mutates in place for per-frame speed.
 */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const CLARO = `varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uPasso; vec3 p(vec2 o) { return min(texture2D(uTex, vUv + o * uPasso).rgb, vec3(12.0)); }
  void main() { vec3 c = (p(vec2(-1, -1)) + p(vec2(1, -1)) + p(vec2(-1, 1)) + p(vec2(1, 1))) * 0.25;
  #ifdef CORTE
    c *= smoothstep(1.0, 2.4, max(c.r, max(c.g, c.b)));
  #endif
  gl_FragColor = vec4(c, 1.0); }`;
const BORRA = 'varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uPasso; void main() { vec3 c = texture2D(uTex, vUv).rgb * 0.227; c += (texture2D(uTex, vUv + uPasso * 1.385).rgb + texture2D(uTex, vUv - uPasso * 1.385).rgb) * 0.316; c += (texture2D(uTex, vUv + uPasso * 3.231).rgb + texture2D(uTex, vUv - uPasso * 3.231).rgb) * 0.0705; gl_FragColor = vec4(c, 1.0); }';
const FINAL = `varying vec2 vUv; uniform sampler2D uTex, uProf, uB1, uB2; uniform mat4 uInv, uAntes; uniform float uGotas, uTempo, uForca, uBrilho, uGrao, uAspecto, toneMappingExposure;
  #define TONE_MAPPING
  ${THREE.ShaderChunk.tonemapping_pars_fragment.replace('uniform float toneMappingExposure;', '')}
  float sorteia(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  /** Gotas na lente: nascem, escorrem e somem; cada uma entorta a imagem atrás dela. */
  vec2 gota(vec2 uv, float n, float ritmo) { vec2 g = uv * n, i = floor(g), f = fract(g) - 0.5; float s = sorteia(i + n), t = fract(uTempo * ritmo + s * 13.0); if (s > uGotas * 0.7) return vec2(0.0); vec2 c = (vec2(fract(s * 91.0), fract(s * 37.0)) - 0.5) * 0.5; c.y += 0.12 - t * 0.24; vec2 d = (f - c) * vec2(1.0, 0.8); float r = (0.07 + 0.13 * fract(s * 53.0)) * smoothstep(1.0, 0.5, t) * smoothstep(0.0, 0.05, t); float k = length(d); return k < r ? -d / r * (1.0 - sqrt(max(0.0, 1.0 - k * k / (r * r)))) * 0.075 : vec2(0.0); }
  void main() {
    vec2 lente = vec2(0.0); if (uGotas > 0.01) { vec2 g = vUv * vec2(uAspecto, 1.0); lente = gota(g, 9.0, 0.21) + gota(g + 3.7, 17.0, 0.33); }
    vec4 meio = texture2D(uTex, vUv + lente); vec3 c = min(meio.rgb, vec3(30.0));
    #ifdef PASSOS
      if (uForca > 0.0 && meio.a > 0.02 && lente == vec2(0.0)) {
        vec4 w = uInv * vec4(vec3(vUv, texture2D(uProf, vUv).r) * 2.0 - 1.0, 1.0), a = uAntes * vec4(w.xyz / w.w, 1.0);
        vec2 vel = (vUv - (a.xy / a.w * 0.5 + 0.5)) * uForca; vel *= min(1.0, 0.055 / max(1e-5, length(vel)));
        float s = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5, pesos = 0.001; vec3 soma = c * 0.001;
        for (int i = 0; i < PASSOS; i++) { vec4 t = texture2D(uTex, vUv + vel * ((float(i) + 0.5 + s) / float(PASSOS) - 0.5)); float p = 0.0005 + t.a; soma += min(t.rgb, vec3(12.0)) * p; pesos += p; }
        c = mix(c, soma / pesos, meio.a);
      }
    #endif
    c += (texture2D(uB1, vUv).rgb * 0.55 + texture2D(uB2, vUv).rgb * 0.7) * uBrilho;
    c = ACESFilmicToneMapping(c);
    // Sombra um pouco fria, luz quente, contraste e cor leves.
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.14); c *= mix(vec3(0.95, 0.99, 1.06), vec3(1.035, 1.005, 0.95), smoothstep(0.02, 0.5, l)); c = max(c, 0.0); c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);
    vec2 d = (vUv - 0.5) * vec2(min(uAspecto, 1.6) / 1.6, 1.0); c *= 1.0 - 0.75 * dot(d, d);
    c = sRGBTransferOETF(vec4(c, 1.0)).rgb; c += (fract(sin(dot(gl_FragCoord.xy + uGrao, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.018;
    gl_FragColor = vec4(c, 1.0);
  }`;
type Alvo = THREE.WebGLRenderTarget;
interface Motor { readonly camera: THREE.Camera; readonly scene: THREE.Scene; setRenderTarget(a: { render(): void } | null): void }

export class Acabamento {
  borrao = true; /** Gotas na lente, de 0 a 1. */ gotas = 0; private readonly quad = new FullScreenQuad(); private readonly tam = new THREE.Vector2(); private alvos: { mundo: Alvo; p1: Alvo; p2: Alvo; g1: Alvo; g2: Alvo; fim: Alvo } | null = null;
  private readonly claro: THREE.ShaderMaterial; private readonly menor: THREE.ShaderMaterial; private readonly borra: THREE.ShaderMaterial; private readonly fim: THREE.ShaderMaterial; private readonly fxaa: THREE.ShaderMaterial;
  private readonly vp = new THREE.Matrix4(); private readonly inv = new THREE.Matrix4(); private readonly antes = new THREE.Matrix4(); private readonly onde = new THREE.Vector3(); private corte = true; private dt = 1 / 60;
  constructor(private readonly r: THREE.WebGLRenderer, private readonly motor: Motor, passos: number) {
    const base = { vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending }, filtro = (f: string, defines: Record<string, string> = {}): THREE.ShaderMaterial => new THREE.ShaderMaterial({ ...base, fragmentShader: f, defines, uniforms: { uTex: { value: null }, uPasso: { value: new THREE.Vector2() } } });
    this.claro = filtro(CLARO, { CORTE: '' }); this.menor = filtro(CLARO); this.borra = filtro(BORRA);
    this.fim = new THREE.ShaderMaterial({ ...base, fragmentShader: FINAL, defines: passos ? { PASSOS: String(passos) } : {}, uniforms: { uTex: { value: null }, uProf: { value: null }, uB1: { value: null }, uB2: { value: null }, uInv: { value: this.inv }, uAntes: { value: this.antes }, uForca: { value: 0 }, uGotas: { value: 0 }, uTempo: { value: 0 }, uBrilho: { value: 0.32 }, uGrao: { value: 0 }, uAspecto: { value: 1 }, toneMappingExposure: { value: 1 } } });
    this.fxaa = new THREE.ShaderMaterial({ ...base, vertexShader: FXAAShader.vertexShader, fragmentShader: FXAAShader.fragmentShader, uniforms: { tDiffuse: { value: null }, resolution: { value: new THREE.Vector2() } } });
    motor.setRenderTarget(this);
  }
  /** Chamar a cada quadro com o tempo real; `pulou` evita o risco quando a câmera troca de lugar. */
  passar(dt: number, pulou = false): void { this.dt = Math.max(dt, 1 / 240); if (pulou) this.corte = true; }
  private ajustar(): void {
    this.r.getDrawingBufferSize(this.tam); const { x, y } = this.tam; if (this.alvos && this.alvos.mundo.width === x && this.alvos.mundo.height === y) return; this.limpar();
    const novo = (k: number, o: THREE.RenderTargetOptions = {}): Alvo => new THREE.WebGLRenderTarget(Math.max(1, Math.floor(x / k)), Math.max(1, Math.floor(y / k)), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    const mundo = novo(1, { depthBuffer: true }); mundo.depthTexture = new THREE.DepthTexture(mundo.width, mundo.height, THREE.UnsignedIntType);
    this.alvos = { mundo, p1: novo(4), p2: novo(4), g1: novo(8), g2: novo(8), fim: novo(1, { type: THREE.UnsignedByteType }) }; this.corte = true;
  }
  private filtrar(m: THREE.ShaderMaterial, de: Alvo, para: Alvo, x: number, y: number): void { m.uniforms.uTex!.value = de.texture; (m.uniforms.uPasso!.value as THREE.Vector2).set(x / de.width, y / de.height); this.desenhar(m, para); }
  private desenhar(m: THREE.ShaderMaterial, para: Alvo | null): void { this.quad.material = m; this.r.setRenderTarget(para); this.quad.render(this.r); }
  render(): void {
    this.ajustar(); const a = this.alvos!, c = this.motor.camera as THREE.PerspectiveCamera, u = this.fim.uniforms;
    this.r.setRenderTarget(a.mundo); this.r.render(this.motor.scene, c); const chamadas = { ...this.r.info.render };
    this.vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.inv.copy(this.vp).invert();
    const andou = this.onde.distanceTo(c.position); if (andou > 7) this.corte = true; this.onde.copy(c.position);
    // O obturador fica aberto meio sexagésimo de segundo, seja qual for a taxa de quadros.
    u.uForca!.value = this.borrao && !this.corte ? Math.min(1.2, (0.62 / 60) / this.dt) : 0; this.corte = false; u.uGotas!.value += (this.gotas - u.uGotas!.value) * Math.min(1, this.dt * 0.8); u.uTempo!.value = (u.uTempo!.value + this.dt) % 1000;
    this.filtrar(this.claro, a.mundo, a.p1, 1, 1); this.filtrar(this.borra, a.p1, a.p2, 1, 0); this.filtrar(this.borra, a.p2, a.p1, 0, 1); this.filtrar(this.menor, a.p1, a.g1, 1, 1); this.filtrar(this.borra, a.g1, a.g2, 1.4, 0); this.filtrar(this.borra, a.g2, a.g1, 0, 1.4);
    u.uTex!.value = a.mundo.texture; u.uProf!.value = a.mundo.depthTexture; u.uB1!.value = a.p1.texture; u.uB2!.value = a.g1.texture; u.uAspecto!.value = this.tam.x / this.tam.y; u.uGrao!.value = (u.uGrao!.value + 17.3) % 97; u.toneMappingExposure!.value = this.r.toneMappingExposure;
    this.desenhar(this.fim, a.fim); this.fxaa.uniforms.tDiffuse!.value = a.fim.texture; (this.fxaa.uniforms.resolution!.value as THREE.Vector2).set(1 / this.tam.x, 1 / this.tam.y); this.desenhar(this.fxaa, null);
    this.antes.copy(this.vp); Object.assign(this.r.info.render, chamadas);
  }
  private limpar(): void { if (!this.alvos) return; this.alvos.mundo.depthTexture?.dispose(); for (const t of Object.values(this.alvos)) t.dispose(); this.alvos = null; }
}
