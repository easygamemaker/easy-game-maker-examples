// Folha de conferência dos movimentos: veste um corpo com cada clipe e fotografa quadro a quadro.
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Movimentos, criarPose } from '../src/anim/movimentos.ts';
import { Esqueleto } from '../src/anim/esqueleto.ts';
const NEUTRA = { x: 0, z: 1, k: 1 };

const par = new URLSearchParams(location.search);
const LARG = 200, ALT = 230, COL = +(par.get('col') ?? 9);
const clipes = (par.get('clipes') ?? 'dribleParado').split(',');
const mov = await Movimentos.abrir('/mov/movimentos.bin');
const gltf = await new GLTFLoader().loadAsync('/modelos/' + (par.get('corpo') ?? 'duda') + '.glb');
const cena = new T.Scene(); cena.background = new T.Color('#cfd6dc');
cena.add(new T.HemisphereLight('#ffffff', '#8a7f70', 2.2)); const sol = new T.DirectionalLight('#fff2dd', 2.6); sol.position.set(2, 5, 3); cena.add(sol);
const grade = new T.GridHelper(20, 40, '#888', '#aaa'); cena.add(grade);
const atleta = new T.Group(); atleta.add(gltf.scene); cena.add(atleta);
let malha!: T.SkinnedMesh; gltf.scene.traverse((o) => { if ((o as T.SkinnedMesh).isSkinnedMesh) malha = o as T.SkinnedMesh; o.frustumCulled = false; });
gltf.scene.updateMatrixWorld(true);
const esq = new Esqueleto(atleta, malha);
const bola = new T.Mesh(new T.SphereGeometry(0.12, 20, 14), new T.MeshStandardMaterial({ color: '#c8551b', roughness: 0.8 })); cena.add(bola);
const g = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); g.setSize(LARG * COL, ALT * clipes.length); document.body.append(g.domElement); g.autoClear = false; g.setScissorTest(true);
const cam = new T.PerspectiveCamera(30, LARG / ALT, 0.1, 50); const pose = criarPose();
const az = +(par.get('az') ?? 55) * Math.PI / 180, perto = +(par.get('perto') ?? 5.2);
const medidas: Record<string, unknown> = {};
clipes.forEach((nome, l) => {
  const c = mov.clipe(nome); esq.firmarPes(pose, 1, NEUTRA, true);
  // Mede o escorregão: anda pelo clipe inteiro com a velocidade da captura e olha o pé apoiado.
  let pior = 0, piorSem = 0; const ini: (T.Vector3 | null)[] = [null, null], iniS: (T.Vector3 | null)[] = [null, null]; const p = new T.Vector3();
  const voltas = c.ciclo ? 2 : 1, dt = 1 / 60;
  for (let t = 0; t < c.dur * voltas; t += dt) {
    mov.ler(nome, t, pose);
    if (c.ciclo) atleta.position.set(c.vel![0] * esq.perna * t, 0, c.vel![1] * esq.perna * t); else atleta.position.set(pose.raiz[0]! * esq.perna, 0, pose.raiz[1]! * esq.perna);
    esq.vestir(pose);
    const marca = (lista: (T.Vector3 | null)[]): number => { let m = 0; ['LeftFoot', 'RightFoot'].forEach((n, s) => { atleta.getObjectByName(n)!.getWorldPosition(p); if (pose.apoio[s]! > 0.5) { lista[s] ??= p.clone(); m = Math.max(m, Math.hypot(p.x - lista[s]!.x, p.z - lista[s]!.z)); } else lista[s] = null; }); return m; };
    piorSem = Math.max(piorSem, marca(iniS)); esq.firmarPes(pose, dt, NEUTRA); if (t > 0.1) pior = Math.max(pior, marca(ini)); else { ini[0] = ini[1] = null; }
  }
  medidas[nome] = `pe solto ${(piorSem * 100).toFixed(1)} cm, firmado ${(pior * 100).toFixed(1)} cm`;
  esq.firmarPes(pose, 1, NEUTRA, true);
  for (let k = 0; k < COL; k++) {
    const t = c.dur * k / (c.ciclo ? COL : COL - 1); mov.ler(nome, t, pose);
    if (c.ciclo) atleta.position.set(0, 0, 0); else atleta.position.set(pose.raiz[0]! * esq.perna, 0, pose.raiz[1]! * esq.perna);
    esq.vestir(pose); esq.firmarPes(pose, 0, NEUTRA);
    bola.visible = !!(c.bola ?? (c.chave && t <= c.chave)); esq.palma('D', 0.13, bola.position);
    const y = par.get('perto') ? 1.25 : 1.15; cam.position.set(atleta.position.x + Math.sin(az) * perto, y + 0.35, atleta.position.z + Math.cos(az) * perto); cam.lookAt(atleta.position.x, y, atleta.position.z);
    g.setViewport(k * LARG, (clipes.length - 1 - l) * ALT, LARG, ALT); g.setScissor(k * LARG, (clipes.length - 1 - l) * ALT, LARG, ALT); g.clear(); g.render(cena, cam);
  }
});
Object.assign(window, { pronto: true, medidas });
