/** O gramado: faixas de corte, variação da grama e linhas oficiais, tudo desenhado na placa de vídeo. */
import * as THREE from 'three';
import { CAMPO } from '../jogo/campo.ts';
import { relevoMiudo } from './atleta.ts';
import { reflexo } from './clima.ts';
import { molhado } from './molhado.ts';
import { NUCLEO } from './sol.ts';

const LINHAS = `
varying vec3 vChao; uniform sampler2D uRuido; uniform sampler2D uGrama; uniform vec3 uPainel; uniform float uMolhado; uniform vec3 uReflexo;
float traco(float d, float meia) { float a = max(fwidth(d), 0.004); meia = max(meia, a * 0.6); return 1.0 - smoothstep(meia - a * 0.7, meia + a * 0.7, abs(d)); }
float caixa(vec2 p, vec2 m) { vec2 d = abs(p) - m; return max(d.x, d.y); }
float linhas(vec2 p) {
  vec2 a = abs(p); float w = 0.06, dentro = step(caixa(p, vec2(${CAMPO.meioX.toFixed(2)}, ${CAMPO.meioZ.toFixed(2)})), 0.12), l = 0.0;
  l = max(l, traco(caixa(p, vec2(${CAMPO.meioX.toFixed(2)}, ${CAMPO.meioZ.toFixed(2)})), w));
  l = max(l, traco(p.x, w)); l = max(l, traco(length(p) - ${CAMPO.circulo.toFixed(2)}, w)); l = max(l, 1.0 - smoothstep(0.13, 0.2, length(p)));
  vec2 g = vec2(${CAMPO.meioX.toFixed(2)} - a.x, a.y);
  l = max(l, traco(max(g.x - ${CAMPO.areaX.toFixed(2)}, g.y - ${CAMPO.areaZ.toFixed(2)}), w)); l = max(l, traco(max(g.x - ${CAMPO.pequenaX.toFixed(2)}, g.y - ${CAMPO.pequenaZ.toFixed(2)}), w));
  vec2 m = g - vec2(${CAMPO.marca.toFixed(2)}, 0.0); l = max(l, 1.0 - smoothstep(0.12, 0.18, length(m))); l = max(l, traco(length(m) - ${CAMPO.circulo.toFixed(2)}, w) * step(${CAMPO.areaX.toFixed(2)}, g.x));
  l = max(l, traco(length(vec2(${CAMPO.meioX.toFixed(2)}, ${CAMPO.meioZ.toFixed(2)}) - a) - 1.0, w));
  return l * dentro;
}
`;
export function criarGramado(painel: { value: THREE.Color }, foto: THREE.Texture): THREE.Mesh {
  const ruido = new THREE.DataTexture(relevoMiudo(), 256, 256, THREE.RGBAFormat); ruido.wrapS = ruido.wrapT = THREE.RepeatWrapping; ruido.minFilter = THREE.LinearMipmapLinearFilter; ruido.magFilter = THREE.LinearFilter; ruido.generateMipmaps = true; ruido.anisotropy = 4; ruido.needsUpdate = true;
  // Grama é fosca: o material sem reflexo dá a mesma imagem por bem menos, e ela cobre a tela quase toda.
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = (s) => {
    s.uniforms.uRuido = { value: ruido }; s.uniforms.uGrama = { value: foto }; s.uniforms.uPainel = painel; s.uniforms.uMolhado = molhado; s.uniforms.uReflexo = reflexo;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vChao;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvChao = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${LINHAS}`).replace('#include <map_fragment>', `
  vec2 p = vChao.xz; float faixa = sin(p.x * 3.14159265 / 5.25), k = smoothstep(-0.06, 0.06, faixa), cruz = smoothstep(-0.05, 0.05, sin(p.y * 3.14159265 / 6.8));
  vec3 folha = texture2D(uGrama, p * 0.8).rgb / 0.157; float fio = dot(folha, vec3(0.3, 0.55, 0.15));
  vec3 largo = texture2D(uRuido, p * 0.021).rgb, medio = texture2D(uRuido, p * 0.13).rgb;
  vec3 verde = mix(vec3(0.074, 0.150, 0.024), vec3(0.108, 0.196, 0.036), k * 0.9 + cruz * 0.1);
  verde *= 0.80 + medio.b * 0.22 + largo.b * 0.2; // De longe a folha vira média: a foto repetida não pode desenhar uma grade.
  verde *= mix(vec3(1.0), folha, 0.85 * (1.0 - smoothstep(0.012, 0.045, max(fwidth(p.x), fwidth(p.y))))); verde += vec3(0.022, 0.012, 0.0) * smoothstep(0.55, 0.8, largo.b);
  verde *= 1.0 - 0.24 * uMolhado;
  diffuseColor.rgb = mix(verde, vec3(0.80, 0.83, 0.78), linhas(p) * (0.62 + 0.3 * min(fio, 1.2)));`);
    // O painel aceso tinge a grama ao pé dele.
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `
  { vec2 a = abs(vChao.xz) - vec2(${NUCLEO.x.toFixed(1)}, ${NUCLEO.z.toFixed(1)}); float falta = 12.0 - (length(max(a, 0.0)) + min(max(a.x, a.y), 0.0)); totalEmissiveRadiance += uPainel * diffuseColor.rgb * exp(-max(falta, 0.0) * 0.75) * step(0.0, falta) * 0.7;
    // Molhada, a grama devolve o céu quando vista de lado, mais forte onde a água junta.
    if (uMolhado > 0.0) { float raso = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 4.0), poca = smoothstep(0.5, 0.78, texture2D(uRuido, vChao.xz * vec2(0.09, 0.05)).b) * smoothstep(0.35, 0.65, texture2D(uRuido, vChao.xz * 0.31).b); totalEmissiveRadiance += uReflexo * raso * (0.1 + 0.34 * poca) * uMolhado; } }`);
  };
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(2 * NUCLEO.x + 36, 2 * NUCLEO.z + 36).rotateX(-Math.PI / 2), mat); chao.receiveShadow = true; chao.renderOrder = 1;   // Depois dos jogadores: não pinta o que eles cobrem.
  chao.name = 'gramado'; return chao;
}
