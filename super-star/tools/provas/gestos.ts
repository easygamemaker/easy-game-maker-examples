// Câmera lenta dos gestos com a bola, com medida do pé de apoio e do contato. ?corpo=nando
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { Movimentos, criarPose } from '../../src/anim/movimentos.ts';
import { Esqueleto } from '../../src/anim/esqueleto.ts';
import { vestir } from '../../src/cena/atleta.ts';
const W = 960, H = 540, RAIO = 0.11, par = new URLSearchParams(location.search);
const mov = await Movimentos.abrir('/public/mov/movimentos.bin'), gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/tools/.cache/${par.get('corpo') ?? 'nando'}.glb`);
const cena = new T.Scene(); cena.background = new T.Color('#b9cfe0'); cena.add(new T.HemisphereLight('#eaf3ff', '#5d7040', 1.9));
const sol = new T.DirectionalLight('#fff1d8', 3); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.normalBias = 0.02; Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); cena.add(sol, sol.target);
const chao = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshStandardMaterial({ color: '#4a8a34', roughness: 1 })); chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; cena.add(chao, new T.GridHelper(60, 120, '#3c742a', '#427d2f'));
const atleta = new T.Group(); atleta.add(gltf.scene); cena.add(atleta); let malha!: T.SkinnedMesh;
gltf.scene.traverse((o) => { if ((o as T.SkinnedMesh).isSkinnedMesh) { malha = o as T.SkinnedMesh; malha.castShadow = true; malha.frustumCulled = false; } }); vestir(malha); gltf.scene.updateMatrixWorld(true);
const esq = new Esqueleto(atleta, malha), pose = criarPose();
const gomos = document.createElement('canvas'); gomos.width = 256; gomos.height = 128; const x = gomos.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#16243c'; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { x.beginPath(); x.arc(i * 43 + (j % 2) * 21, 22 + j * 42, 11, 0, 7); x.fill(); }
const bola = new T.Mesh(new T.SphereGeometry(RAIO, 28, 18), new T.MeshStandardMaterial({ map: new T.CanvasTexture(gomos), roughness: 0.5 })); bola.castShadow = true; cena.add(bola);
const g = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); g.setSize(W, H); g.shadowMap.enabled = true; g.toneMapping = T.ACESFilmicToneMapping; document.body.append(g.domElement);
const cam = new T.PerspectiveCamera(30, W / H, 0.1, 80), PAS = { x: 0, z: 1, k: 1 }, DT = 1 / 60;
const osso = (n: string): T.Vector3 => atleta.getObjectByName(n)!.getWorldPosition(new T.Vector3());
const pe = (s: number): [T.Vector3, T.Vector3] => (s ? [osso('RightFoot'), osso('RightToeBase')] : [osso('LeftFoot'), osso('LeftToeBase')]);
const DEITA = /^(mergulho|carrinho|atropelado|derrubado)/;
const VOLTAS = 5, duracao = (n: string): number => mov.clipe(n).dur * (mov.clipe(n).ciclo ? VOLTAS : 1);
function colocar(nome: string, t: number): void { const c = mov.clipe(nome); if (c.ciclo) atleta.position.set(c.vel![0] * esq.perna * t, 0, c.vel![1] * esq.perna * t); else atleta.position.set(pose.raiz[0]! * esq.perna, 0, pose.raiz[1]! * esq.perna); }
/** Ponto mais baixo do corpo, em metros: negativo é dentro do gramado. */
let culpado = ''; function maisBaixo(): number { let m = 9, k = 0; const n = malha.geometry.getAttribute('position').count; for (let i = 0; i < n; i += 3) { const y = malha.getVertexPosition(i, v).applyMatrix4(malha.matrixWorld).y; if (y < m) { m = y; k = i; } } culpado = malha.skeleton.bones[malha.geometry.getAttribute('skinIndex').getX(k)]!.name; return m; }
interface Quadro { bola: T.Vector3; mao: number }
/** Da palma do esqueleto até a pele, em metros. */
const LUVA = 0.045;
const AGARRA = new Set(['defesaAlta', 'defesaBaixa']), v = new T.Vector3();
/** Distância da bola à superfície do corpo, em metros: olha todos os pontos da malha já dobrada. Negativa é dentro. */
function folga(b: T.Vector3): number { let m = 9; const n = malha.geometry.getAttribute('position').count; for (let i = 0; i < n; i++) { malha.getVertexPosition(i, v).applyMatrix4(malha.matrixWorld); m = Math.min(m, v.distanceTo(b)); } return m - RAIO; }
/** Mantém a bola à frente do peito e do rosto: os braços livres da captura a deixariam dentro do corpo. */
function afastar(b: T.Vector3): T.Vector3 {
  const lado = osso('LeftArm').sub(osso('RightArm')).setY(0).normalize(), frente = new T.Vector3(-lado.z, 0, lado.x), eixo = b.y > osso('neck').y ? osso('Head') : osso('Spine'), d = b.clone().sub(eixo), f = d.dot(frente);
  return b.addScaledVector(frente, Math.max(0, 0.33 - f)).addScaledVector(lado, -d.dot(lado) + Math.min(0.35, Math.max(-0.35, d.dot(lado))));
}
/** Fecha as duas mãos nos lados da bola. */
function agarrar(b: T.Vector3, peso: number): void {
  const meio = osso('LeftHand').add(osso('RightHand')).multiplyScalar(0.5), corpo = atleta.position, frente = b.clone().sub(meio).setY(0).lengthSq() > 1e-4 ? b.clone().sub(corpo).setY(0).normalize() : new T.Vector3(0, 0, 1);
  for (const s of ['E', 'D'] as const) for (let volta = 0; volta < 3; volta++) {
    const nome = s === 'E' ? 'LeftHand' : 'RightHand', punho = osso(nome), lateral = new T.Vector3(frente.z, 0, -frente.x).multiplyScalar(s === 'E' ? 1 : -1);
    // A palma olha para o centro da bola e os dedos seguem para a frente, por fora dela.
    const palmaPara = lateral.clone().multiplyScalar(-1).addScaledVector(frente, 0.35).normalize(), dedos = frente.clone().addScaledVector(lateral, 0.35).addScaledVector(new T.Vector3(0, 1, 0), b.y > 1 ? 0.9 : -0.6).normalize();
    esq.virarMao(s, dedos, palmaPara, peso); const palma = esq.palma(s, 0, new T.Vector3());
    esq.alcancar('braco' + s, 'antebraco' + s, 'mao' + s, b.clone().addScaledVector(palmaPara, -(RAIO + LUVA)).add(punho).sub(palma), peso);
  }
}
function por(nome: string, t: number, dt: number): void { mov.ler(nome, t, pose); colocar(nome, t); esq.vestir(pose); const c = mov.clipe(nome); const voa = !!c.ar && t > c.ar[0] && t < c.ar[2]; esq.firmarPes(pose, dt, PAS, voa); if (DEITA.test(nome)) esq.deitar(); }
/** Quanto o pé apoiado anda do começo ao fim de cada apoio marcado na captura, com e sem a trava. */
function escorregao(nome: string, trava: boolean): number {
  const c = mov.clipe(nome), ini: (T.Vector3 | null)[] = [null, null]; let pior = 0; esq.firmarPes(pose, 1, PAS, true); let onde = '';
  for (let t = 0; t <= duracao(nome); t += DT) { mov.ler(nome, t, pose); colocar(nome, t); esq.vestir(pose); const voa = !!c.ar && t > c.ar[0] - 0.034 && t < c.ar[2]; if (trava) esq.firmarPes(pose, t ? DT : 0, PAS, voa);
    for (const s of [0, 1]) if (pose.apoio[s]! > 0.5 && !voa) { const p = pe(s)[0]; ini[s] ??= p.clone(); const d = Math.hypot(p.x - ini[s]!.x, p.z - ini[s]!.z); if (d > pior) { pior = d; onde = `${s ? 'D' : 'E'} ${t.toFixed(2)}`; } } else ini[s] = null; }
  if (trava && pior > 0.03) console.log('escorrega', nome, onde, (pior * 100).toFixed(1));
  return +(pior * 100).toFixed(1);
}
/** Anda pelo gesto inteiro uma vez e guarda o que a segunda passada precisa. */
function preparar(nome: string): { quadros: Quadro[]; medida: Record<string, unknown> } {
  const c = mov.clipe(nome), n = Math.floor(duracao(nome) / DT), goleiro = /^(defesa|mergulho)/.test(nome); let fundo = 9, quando = 0, quem = ''; 
  const pes: [T.Vector3, T.Vector3][][] = [], maos: T.Vector3[][] = [], presas: T.Vector3[] = [];
  esq.firmarPes(pose, 1, PAS, true);
  for (let i = 0; i <= n; i++) {
    por(nome, i * DT, i ? DT : 0); if (i % 4 === 0) { const b = maisBaixo(); if (b < fundo) { fundo = b; quando = i * DT; quem = culpado; } } pes.push([pe(0), pe(1)]); maos.push([esq.palma('E', RAIO + LUVA, new T.Vector3()), esq.palma('D', RAIO + LUVA, new T.Vector3())]); presas.push(goleiro ? afastar(maos[i]![0]!.clone().add(maos[i]![1]!).multiplyScalar(0.5)) : v);
  }
  const em = (t: number): number => Math.min(n, Math.max(0, Math.round(t / DT))), quadros: Quadro[] = [], medida: Record<string, unknown> = { apoioCm: { captura: escorregao(nome, false), comTrava: escorregao(nome, true) }, fundoCm: [+(fundo * 100).toFixed(1), +quando.toFixed(2), quem] };
  if (goleiro) {
    const k = em(c.chave!), meio = (i: number): T.Vector3 => presas[i]!.clone(), alvo = meio(k); const uma = !AGARRA.has(nome), so = nome.startsWith('mergulho') ? (nome === 'mergulhoD' ? 1 : 0) : maos[k]![0]!.y > maos[k]![1]!.y ? 0 : 1; if (uma) alvo.copy(maos[k]![so]!);
    /** Lado do rebote: sempre para longe do corpo. */
    const fora = Math.sign(alvo.x - (pes[k]![0]![0].x + pes[k]![1]![0].x) / 2) || 1;
    esq.firmarPes(pose, 1, PAS, true); for (let i = 0; i <= k; i++) por(nome, i * DT, i ? DT : 0); if (!uma) agarrar(alvo, 1); medida.luvaCm = +(folga(alvo) * 100).toFixed(1);
    for (let i = 0; i <= n; i++) { const f = (i - k) * DT; if (uma && f >= 0) { quadros.push({ bola: alvo.clone().add(new T.Vector3(fora * 5 * f, 1.5 * f - 4.9 * f * f, 2 * f)).setY(Math.max(RAIO, alvo.y + 1.5 * f - 4.9 * f * f)), mao: 0 }); continue; } quadros.push({ mao: uma ? 0 : Math.min(1, Math.max(0, 1 + f / 0.12)), bola: f < 0 ? alvo.clone().add(new T.Vector3(-f * 1.5, -f * (nome === 'defesaBaixa' ? 0 : -1.2) , -f * 14)).setY(Math.max(RAIO, alvo.y + f * (nome === 'defesaBaixa' ? 0 : 2) )) : meio(i) }); }
  } else {
    const passadas: [number, 0 | 1][] = [];
    // Na corrida, a chuteira direita encontra a bola quando o pé está mais à frente do corpo.
    if (c.ciclo) for (let volta = 0; volta < VOLTAS; volta++) { let m = -9, q = 0; for (let i = em(volta * c.dur); i < em((volta + 1) * c.dur); i++) { const f = pes[i]![1]![1].z - c.vel![1] * esq.perna * i * DT; if (f > m) { m = f; q = i; } } passadas.push([q * DT, 1]); }
    const toques = c.ciclo ? passadas : c.toques ?? [[c.chave!, pes[em(c.chave!)]![1]![1].distanceTo(pes[em(c.chave!) - 1]![1]![1]) > pes[em(c.chave!)]![0]![1].distanceTo(pes[em(c.chave!) - 1]![0]![1]) ? 1 : 0] as [number, 0 | 1]];
    const lugar = toques.map(([t, s]) => { const p = pes[em(t)]![s]!, q = pes[Math.max(0, em(t) - 1)]![s]!, dir = c.ciclo ? new T.Vector3(0, 0, 1) : p[1].clone().sub(q[1]).setY(0).normalize(); const alto = Math.min(p[0].y, p[1].y); return { i: em(t), p: p[1].clone().setY(RAIO).addScaledVector(dir, RAIO + 0.03), dir, alto }; });
    // Encosta a bola na chuteira de verdade: recua ou avança até a superfície do pé tocar a bola.
    esq.firmarPes(pose, 1, PAS, true); let prox = 0; medida.pontaCm = [];
    for (let i = 0; i <= n && prox < lugar.length; i++) { por(nome, i * DT, i ? DT : 0); const l = lugar[prox]!; if (i !== l.i) continue; let a = -0.25, b = 0.25; for (let z = 0; z < 9; z++) { const m = (a + b) / 2; if (folga(l.p.clone().addScaledVector(l.dir, m)) < 0) a = m; else b = m; } l.p.addScaledVector(l.dir, b); (medida.pontaCm as number[]).push(+(folga(l.p) * 100).toFixed(1)); prox++; }
        for (let i = 0; i <= n; i++) {
      let k = -1; lugar.forEach((l, j) => { if (i >= l.i) k = j; }); let b: T.Vector3;
      if (k < 0) b = lugar[0]!.p.clone(); else if (k < lugar.length - 1) { const u = (i - lugar[k]!.i) / (lugar[k + 1]!.i - lugar[k]!.i); b = lugar[k]!.p.clone().lerp(lugar[k + 1]!.p, c.ciclo ? 1 - (1 - u) ** 1.6 : 1 - (1 - u) ** 3); }
      else { const f = (i - lugar[k]!.i) * DT, v = nome === 'chuteForte' || nome === 'chuteCorrendo' || nome.startsWith('penalti') ? 24 : nome === 'chuteColocado' ? 13 : nome === 'carrinho' ? 7 : 2.2; b = lugar[k]!.p.clone().addScaledVector(lugar[k]!.dir, v * f); if (v > 14) b.y = Math.max(RAIO, RAIO + 5 * f - 4.9 * f * f); }
      quadros.push({ bola: b, mao: 0 });
    }
  }
  return { quadros, medida };
}
const feitos = new Map<string, ReturnType<typeof preparar>>();
const medidas = Object.fromEntries([...mov.clipes.keys()].map((n) => { const f = preparar(n); feitos.set(n, f); return [n, f.medida]; }));
/** Desenha o quadro `i` do gesto e devolve a imagem. Os quadros têm de ser pedidos em ordem, por causa da trava dos pés. */
function quadro(nome: string, i: number, az: number, perto: number): string {
  const f = feitos.get(nome)!; bola.visible = !/^(atropelado|derrubado)/.test(nome); if (i === 0) esq.firmarPes(pose, 1, PAS, true); por(nome, i * DT, i ? DT : 0); const ant = bola.position.clone(); bola.position.copy(f.quadros[i]!.bola); if (f.quadros[i]!.mao) agarrar(bola.position, f.quadros[i]!.mao); bola.rotateOnWorldAxis(new T.Vector3(1, 0, 0), bola.position.distanceTo(ant) / RAIO);
  const a = az * Math.PI / 180, p = atleta.position; sol.target.position.copy(p); sol.position.set(p.x + 3, 8, p.z + 4); cam.position.set(p.x + Math.sin(a) * perto, 1.5, p.z + Math.cos(a) * perto); cam.lookAt(p.x, 0.95, p.z); g.render(cena, cam); return g.domElement.toDataURL('image/jpeg', 0.88);
}
Object.assign(window, { pronto: true, medidas, quadro, total: (n: string) => feitos.get(n)!.quadros.length });
