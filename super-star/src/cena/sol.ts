/** O sol da tarde e a sombra da cobertura: toda superfície iluminada do jogo pergunta aqui se o sol a alcança. */
import * as THREE from 'three';

/** Direção de onde vem o sol. Baixo e do lado da câmera: a cobertura corta o gramado em luz e sombra. */
export const SOL = new THREE.Vector3(30, 36, 41);
/** Anel do estádio: retângulo central mais um raio. Placas, arquibancadas e teto usam o mesmo contorno. */
export const NUCLEO = { x: 46, z: 26.5 } as const;
export const TETO = { y: 27, abre: 12.5, vidro: 9.5 } as const;
const n = (v: number): string => v.toFixed(4);

const FUNCAO = `
float solDaCobertura(vec3 vista, vec3 luz) {
  // Só o sol da tarde, que vem de x positivo, passa pela cobertura. Refletor, céu fechado e estádio aberto usam x negativo.
  if ((transpose(mat3(viewMatrix)) * luz).x < 0.0) return 1.0;
  vec3 w = transpose(mat3(viewMatrix)) * (vista - viewMatrix[3].xyz);
  if (w.y > ${n(TETO.y - 0.4)}) return 1.0;
  vec2 h = w.xz + vec2(${n(SOL.x / SOL.y)}, ${n(SOL.z / SOL.y)}) * (${n(TETO.y)} - w.y), a = abs(h) - vec2(${n(NUCLEO.x)}, ${n(NUCLEO.z)});
  float d = length(max(a, 0.0)) + min(max(a.x, a.y), 0.0) - ${n(TETO.abre)}, s = 0.8;
  if (d < -s) return 1.0;
  // A faixa de dentro é translúcida, com as treliças à vista; o resto é telha.
  float ao = a.x > 0.0 && a.y > 0.0 ? ${n(NUCLEO.x)} + atan(a.x, a.y) * 17.2 : a.y > a.x ? abs(h.x) : ${n(NUCLEO.x + 27 + NUCLEO.z)} - abs(h.y), viga = 1.0 - smoothstep(0.35, 1.0, abs(fract(ao / 9.0) - 0.5) * 9.0), diag = 1.0 - smoothstep(0.15, 0.65, abs(fract((ao + d * 0.95) / 9.0) - 0.5) * 9.0);
  float aro = 1.0 - smoothstep(0.45, 1.0, abs(d - 0.5)), meio = 1.0 - smoothstep(0.15, 0.6, abs(d - 5.2));
  float vidro = 0.74 * (1.0 - 0.85 * max(max(viga, diag * 0.7), max(aro, meio * 0.7)));
  return mix(mix(1.0, vidro, smoothstep(-s, s, d)), 0.0, smoothstep(${n(TETO.vidro)} - s, ${n(TETO.vidro)} + s, d));
}
`;
let pronto = false;
/** Ensina a sombra da cobertura a todos os materiais. Chamar antes do primeiro desenho. */
export function ligarSol(): void {
  if (pronto) return; pronto = true; const c = THREE.ShaderChunk as Record<string, string>, chama = 'getDirectionalLightInfo( directionalLight, directLight );';
  if (!c['lights_fragment_begin']!.includes(chama)) return;
  c['lights_pars_begin'] = c['lights_pars_begin']! + FUNCAO;
  c['lights_fragment_begin'] = c['lights_fragment_begin']!.replace(chama, `${chama}\n\t\tdirectLight.color *= solDaCobertura( geometryPosition, directLight.direction );`);
}
