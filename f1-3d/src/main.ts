import * as THREE from 'three';
import { createGame, lights } from 'easy-game-maker/3d';
import { Acabamento } from './cena/acabamento.ts';
import { Camera } from './cena/camera.ts';
import { Clima3D } from './cena/clima3d.ts';
import { Carro3D, Rodas, carregarCarro } from './cena/carro3d.ts';
import { Efeitos } from './cena/efeitos.ts';
import { Fantasma3D } from './cena/fantasma3d.ts';
import { apagar, buscar, guardar } from './guarda.ts';
import * as camp from './regras/campeonato.ts';
import { Comparador, Gravador, ler as lerFantasma, onde, type Fantasma } from './regras/fantasma.ts';
import { carregarMecanico } from './cena/tropa.ts';
import { Mecanicos } from './cena/equipe3d.ts';
import { Pista3D } from './cena/pista3d.ts';
import { aliviar, desenhaPorCpu, nomeDaPlaca, placaModesta } from './cena/placa.ts';
import { carregarTexturas } from './cena/texturas.ts';
import { LIMITE_DA_VIA, type Pedido } from './regras/box.ts';
import { FACIL, MEDIO, REAL, girarVolante, type Ajudas, type Comando } from './regras/carro.ts';
import { CIRCUITOS, circuito, type CircuitoId } from './regras/circuitos.ts';
import { PASSO, angulo, limitar, suave } from './regras/comum.ts';
import { bicoNoAr } from './regras/coreografia.ts';
import { Corrida, type Evento, type Opcoes } from './regras/corrida.ts';
import { ESCOLHIVEIS, donoDoCarro, equipe, idDoCarro, type EquipeId } from './regras/equipes.ts';
import { Engenheiro } from './regras/engenheiro.ts';
import { planejar } from './regras/estrategia.ts';
import { FALAS, Fila, type Radio } from './regras/falas.ts';
import { Pista } from './regras/pista.ts';
import type { Composto } from './regras/pneus.ts';
import type { Cena, Clima } from './regras/tempo.ts';
import { bombeia, falaDaParada, instante, ruidos, type Instante } from './regras/ruidos.ts';
import { Tracado } from './regras/tracado.ts';
import { Som } from './som.ts';
import { $, Tela, cartazes, opcoes, pneus, relogio } from './tela.ts';

const busca = new URLSearchParams(location.search);
const desenhista = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
/** Telefone ou tablet: o dedo é o apontador principal. */
const dedo = matchMedia('(pointer: coarse)').matches;
const placa = nomeDaPlaca(desenhista), leve = desenhaPorCpu(placa) || busca.has('leve'), modesta = placaModesta(placa) || dedo || busca.has('modesta'), sombra = !leve;
const game = createGame({
  rendererFactory: () => desenhista, fov: 58, near: 0.25, far: 3200, antialias: false, exposure: 1, background: '#b9c4cc',
  ...(leve ? { shadows: false, maxPixelRatio: 0.4 } : { quality: 'auto' as const, ...(modesta ? { maxPixelRatio: dedo ? 1.25 : 0.9 } : {}) }),
  actions: { gas: ['KeyW', 'ArrowUp', 'Pad7'], freio: ['KeyS', 'ArrowDown', 'Pad6'], esquerda: ['KeyA', 'ArrowLeft', 'Pad14'], direita: ['KeyD', 'ArrowRight', 'Pad15'], impulso: ['Space', 'Pad0'], sobe: ['KeyE', 'Pad5'], desce: ['KeyQ', 'Pad4'], box: ['KeyB', 'Pad2'], camera: ['KeyC', 'Pad3'], volta: ['KeyR', 'Pad8'], atras: ['KeyV', 'Pad11'], menos: ['KeyZ', 'Pad13'], mais: ['KeyX', 'Pad12'] },
});
game.engine.stop();
const ceu = lights.sky(game.engine, { preset: 'golden', area: 46, shadows: sombra });
const acabamento = leve ? null : new Acabamento(desenhista, game.engine, modesta ? 6 : 9), efeitos = new Efeitos(game.scene);
game.scene.fog = new THREE.Fog('#d9b48c', 260, 2400); const clima = new Clima3D(game.scene, ceu as { sun: THREE.DirectionalLight }, leve ? 350 : modesta ? 1100 : 1900);
const HORA = { serra: { preset: 'golden', elevation: 24, azimuth: 118, ambient: 1.15, intensity: 4.4, colors: { zenith: '#1a4f9e', horizon: '#ecdcc0', ground: '#5a5236', sun: '#ffd6a0' } }, litoral: { preset: 'day', elevation: 52, azimuth: 215, ambient: 1 }, cidade: { preset: 'night', elevation: 58, azimuth: 40, ambient: 4.2, intensity: 6.4, colors: { zenith: '#10141f', horizon: '#3a3a42', ground: '#34343a', sun: '#ffeed6' } } } as const;

const AJUDAS: Readonly<Record<string, { nome: string; ajudas: Ajudas; nivel: number; texto: string }>> = {
  facil: { nome: 'Fácil', ajudas: FACIL, nivel: 0.15, texto: 'O carro ajuda a fazer a curva e a frear, mostra a linha ideal e entra sozinho no box.' },
  medio: { nome: 'Médio', ajudas: MEDIO, nivel: 0.55, texto: 'Você freia, seguindo as cores da linha. Você conduz o carro no box e respeita os 80 km/h.' },
  real: { nome: 'Realista', ajudas: dedo ? { ...REAL, cambio: true } : REAL, nivel: 0.9, texto: dedo ? 'Sem ajudas: roda trava e traseira escapa. O câmbio continua automático.' : 'Sem ajudas: roda trava, traseira escapa e as marchas são suas, em Q e E.' },
};
type Jogo = 'rapida' | 'campeonato' | 'relogio';
interface Escolha { jogo: Jogo; equipe: EquipeId; piloto: 0 | 1; circuito: CircuitoId; voltas: number; modo: string; composto: Composto | null; reabastece: boolean; clima: Clima; semente: number; litros: number }
const pedido = <T extends string>(k: string, lista: readonly T[], padrao: T): T => lista.find((x) => x === busca.get(k)) ?? padrao;
let escolha: Escolha = { jogo: pedido('jogo', ['rapida', 'campeonato', 'relogio'], 'rapida'), equipe: pedido('equipe', ESCOLHIVEIS.map((e) => e.id), 'solaris'), piloto: 0, circuito: pedido('circuito', CIRCUITOS.map((c) => c.id), 'serra'), voltas: Number(busca.get('voltas')) || 5, modo: pedido('modo', Object.keys(AJUDAS), 'facil'), composto: null, reabastece: true, clima: pedido('clima', ['variavel', 'seco', 'chuva'], 'variavel'), semente: 0, litros: 60 };
const semear = (): void => { escolha = { ...escolha, semente: Number(busca.get('semente')) || Math.floor(Math.random() * 1e9) }; }; semear();

const tela = new Tela(), som = new Som(), camera = new Camera(game.camera), robo = busca.has('robo');
const prontas = new Map<CircuitoId, { pista: Pista; tracado: Tracado }>();
const geometria = (id: CircuitoId): { pista: Pista; tracado: Tracado } => { let g = prontas.get(id); if (!g) { const pista = new Pista(circuito(id)); g = { pista, tracado: new Tracado(pista) }; prontas.set(id, g); } return g; };

let corrida: Corrida, cena: Pista3D | null = null, rodas: Rodas | null = null, carros: Carro3D[] = [], equipes3d: Mecanicos | null = null;
let estado: 'menu' | 'corrida' | 'pausa' | 'fim' = 'menu', resto = 0, virar = 0, marcha: -1 | 0 | 1 = 0, marchaAntes = 1, demora = 0;
const antes: { x: number; z: number; rumo: number }[] = [], eu = { x: 0, y: 0, z: 0, rumo: 0, v: 0, gFrente: 0, irregular: 0, atras: false };

/** A linha ideal desenhada no chão: verde acelera, vermelho freia. */
const LINHA = 34, guia = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.42, 2.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), LINHA);
guia.frustumCulled = false; for (let i = 0; i < LINHA; i++) guia.setColorAt(i, new THREE.Color('#5fd35f')); game.add(guia);
const o3 = new THREE.Object3D(), cor = new THREE.Color();

let campeonato = camp.ler(buscar('campeonato')), monta = 9, fantasma: Fantasma | null = null, contra: Comparador | null = null, vulto: Fantasma3D | null = null, tVolta = 0, vultoI = 0; const gravador = new Gravador();
const melhorGuardada = (id: CircuitoId): Fantasma | null => lerFantasma(buscar(`fantasma:${id}`), id);
function chamarFantasma(f: Fantasma | null): void { const p = corrida.pista; let i = 0; fantasma = f; contra = f ? new Comparador(f, (x, z) => { const r = p.projetar(x, z, i || undefined); i = r.i; return r.s; }, p.comprimento) : null; }
/** Contra o relógio: grava cada volta e, quando ela é a melhor, vira o fantasma da próxima. */
function gravar(): void {
  const q = corrida.eu, c = q.carro; if (!q.correu) return;
  if (corrida.eventos.some((e) => e.tipo === 'volta')) {
    const f = gravador.fechar(escolha.circuito, q.ultima!), boa = corrida.eventos.some((e) => e.tipo === 'melhor'), recorde = boa && (!fantasma || f.tempo < fantasma.tempo);
    tela.dizer(boa ? `${recorde ? 'Novo recorde' : 'Volta'}: ${relogio(f.tempo)}` : 'Volta não conta', 3); if (recorde) { guardar(`fantasma:${f.circuito}`, f); chamarFantasma(f); }
  } else if (q.tempoDaVolta < tVolta) gravador.zerar();
  tVolta = q.tempoDaVolta; gravador.passar(q.tempoDaVolta, c.x, c.z, c.rumo);
}
function mostrarFantasma(): void {
  const q = corrida.eu, liga = escolha.jogo === 'relogio' && estado === 'corrida' && q.correu, o = liga && fantasma ? onde(fantasma, q.tempoDaVolta) : null; if (!o) { vulto?.por(null); } else { const r = corrida.pista.projetar(o.x, o.z, vultoI || undefined), olho = game.camera.position; vultoI = r.i; (vulto ??= new Fantasma3D(game.scene)).por({ ...o, y: corrida.pista.em(r.s).y }, Math.hypot(o.x - olho.x, o.z - olho.z)); }
  tela.delta(liga && contra ? contra.diferenca(q.tempoDaVolta, q.s) : null, liga && q.anulada);
}

let naPista = '';
function montar(): void {
  const e = escolha, treino = e.jogo === 'relogio', g = geometria(e.circuito), a = AJUDAS[e.modo]!;
  const o: Opcoes = { circuito: e.circuito, voltas: e.voltas, nivel: a.nivel, semente: e.semente, clima: treino ? 'seco' : e.clima, ...(treino ? { treino, cena: 'sol' as const } : {}), ...(busca.get('cena') ? { cena: busca.get('cena') as Cena } : {}), ajudas: a.ajudas, rivais: !treino && !busca.has('sozinho'), equipe: e.equipe, piloto: e.piloto, reabastece: e.reabastece, robo, ...(treino ? { composto: 'macio' as const } : e.composto ? { composto: e.composto } : {}), litros: treino ? 20 : e.litros };
  corrida = new Corrida(o, g); engenheiro = new Engenheiro(corrida); radio.limpar(); servico = { u: 0, t: 0, livre: false }; avisouMarca = false; trovao = 6;
  if (cena?.pista !== g.pista) {
    cena?.soltar(); equipes3d?.soltar(); ceu.set(HORA[e.circuito]); const alvoSol = ceu.sun.position.clone().sub(ceu.sun.target.position); cena = new Pista3D(g.pista, g.tracado, sombra, desenhista, leve ? 'leve' : modesta ? 'modesta' : 'plena', alvoSol); game.add(cena.grupo); equipes3d = new Mecanicos(game.scene, cena.vagas, sombra, leve);
    const f = game.scene.fog as THREE.Fog; f.near = e.circuito === 'cidade' ? 160 : 260; f.far = e.circuito === 'cidade' ? 1500 : 2400; f.color.set(e.circuito === 'cidade' ? '#2a2c36' : e.circuito === 'litoral' ? '#cfdde6' : '#d9b48c'); clima.base(e.circuito === 'cidade');
  }
  // Com os mesmos carros, aproveita os que já estão na placa: refazer tudo travava meio segundo a cada largada.
  const quais = corrida.carros.map((q) => `${q.id}${q === corrida.eu ? '*' : ''}`).join(); if (quais !== naPista) {
  naPista = quais; for (const c of carros) c.soltar(); rodas?.soltar();
  const r = rodas = new Rodas(game.scene, corrida.carros.length * 4 + 48, sombra);
  carros = corrida.carros.map((q, i) => { const d = donoDoCarro(q.id), c = new Carro3D(d.equipe, d.piloto.numero, r, sombra, q === corrida.eu && !leve); game.add(c.grupo); return c; });
  }
  corrida.carros.forEach((q, i) => { antes[i] = { x: q.carro.x, z: q.carro.z, rumo: q.carro.rumo }; });
  resto = 0; virar = 0; marcha = 0; marchaAntes = 1; demora = 0; cena.acender(0); camera.cortar(corrida.eu.carro.rumo); tela.preparar(corrida); mostrarBox(); gravador.zerar(); tVolta = 0; vultoI = 0; chamarFantasma(treino ? melhorGuardada(e.circuito) : null); $('jogo').classList.toggle('relogio', treino);
  const cores = equipe(e.equipe); document.documentElement.style.setProperty('--cor', cores.cor); document.documentElement.style.setProperty('--tinta', cores.tinta);
  if (leve) aliviar(game.scene);
}

function comando(dt: number): Comando {
  const i = game.input, tecla = Number(i.down('esquerda')) - Number(i.down('direita')), alvo = tecla || -i.move.x;
  virar = tecla || Math.abs(alvo) < 0.02 ? girarVolante(virar, tecla, corrida.eu.carro.vx, dt) : alvo;
  const freia = i.down('freio'), r: Comando = { virar, acelerar: i.down('gas') || (i.touch && !freia && corrida.fase === 'correndo') ? 1 : 0, frear: freia ? 1 : 0, impulso: i.down('impulso'), marcha };
  marcha = 0; return r;
}

const AVISOS: Partial<Record<Evento['tipo'], (e: Evento) => string>> = {
  queimou: () => 'Queimou a largada', limite: (e) => (e.valor < 3 ? `Fora da pista: aviso ${e.valor} de 2` : 'Fora da pista'), punicao: (e) => `Punição de ${e.valor} segundos`, excesso: (e) => `${Math.round(e.valor)} km/h na via dos boxes`,
  ultima: () => 'Última volta', melhor: () => 'Melhor volta da corrida', liberado: (e) => `Parada de ${e.valor.toFixed(1).replace('.', ',')} s`, seco: () => 'Sem combustível',
};
function reagir(e: Evento): void {
  if (e.tipo === 'luz') { cena!.acender(e.valor); som.bip(520, 0.18); return; }
  const treino = corrida.opcoes.treino; if (!treino) for (const f of engenheiro.ouvir(e)) radio.dizer(f, e.tipo === 'liberado' ? 1.6 : e.tipo === 'largou' ? 2.5 : 0.3);
  if (e.tipo === 'largou') { cena!.acender(0); som.bip(1040, 0.5); tela.dizer('Vai!', 1); return; }
  if (e.quem !== corrida.eu.id) return;
  if (e.tipo === 'batida' || e.tipo === 'toque') { som.pancada(e.valor / 12); camera.tremer(e.valor / 16); }
  if (e.tipo === 'parou') { som.pancada(0.5, 900); servico = { u: 0, t: 0, livre: false }; }
  if (e.tipo === 'liberado') { som.bip(880, 0.3); mostrarBox(); radio.dizer('vai'); }
  if (e.tipo === 'voltou') mostrarBox();
  if (treino && ['melhor', 'limite', 'ultima'].includes(e.tipo)) return;
  const f = AVISOS[e.tipo]; if (f) tela.dizer(f(e), 2);
}
const radio = new Fila(); let engenheiro: Engenheiro, servico: Instante = { u: 0, t: 0, livre: false }, avisouMarca = false, trovao = 6;
/** Sons do serviço e falas do engenheiro, no passo do que aparece na tela. */
function ouvirBox(dt: number): void {
  const treino = !!corrida.opcoes.treino; if (!robo && !treino) for (const f of engenheiro.passar(dt)) radio.dizer(f); tela.sugerir(robo || treino || corrida.eu.pedido ? null : engenheiro.sugestao?.pedido ?? null, escolha.reabastece);
  trovao -= dt * Math.max(0, corrida.ceu.chuva - 0.45) * 2; if (trovao < 0) { som.trovejar(); trovao = 14 + Math.random() * 26; }
  const q = corrida.eu, p = corrida.pista, falta = p.box.vaga(q.equipe) - p.diferenca(q.s, 0);
  if (q.parada && q.estado === 'box') { for (const r of ruidos(servico, q.parada)) som.servico(r); const f = falaDaParada(servico, q.parada); if (f === 'segura') radio.dizer(f); servico = instante(q.parada); }
  const perto = q.estado === 'pista' && !!q.pedido && !q.servido && corrida.naVia(q) && falta > 0 && falta < 52; if (perto && !avisouMarca) radio.dizer('marca'); avisouMarca = perto;
  const f = radio.passar(dt, (x) => som.dura(x)); if (f) { som.radio(f); tela.legenda(FALAS[f], som.dura(f) + 0.7); }
}
const cinco = (p: Pedido): Pedido => ({ ...p, litros: Math.min(110, Math.ceil(p.litros / 5) * 5) });
let recolhe = 0;
function mostrarBox(): void {
  // No telefone o painel cobre os números: some sozinho depois de seis segundos sem uso.
  clearTimeout(recolhe); if (dedo) recolhe = window.setTimeout(() => { $('box').hidden = true; }, 6000);
  const q = corrida.eu, a = AJUDAS[escolha.modo]!.ajudas;
  tela.box(q.pedido && !q.servido ? q.pedido : null, escolha.reabastece, a.box ? 'O carro entra sozinho no fim da volta' : `Entre pela ${corrida.pista.box.lado > 0 ? 'esquerda' : 'direita'} antes da reta e pare na sua marca`);
}
function alternarBox(): void {
  const q = corrida.eu; if (estado !== 'corrida' || corrida.opcoes.treino || q.estado !== 'pista' || corrida.guiado(q)) return;
  const pediu = !q.pedido; if (pediu) corrida.pedirBox(cinco((engenheiro.sugestao ?? planejar(corrida, q)).pedido)); else corrida.cancelarBox();
  radio.limpar(); for (const f of engenheiro.respondeu(pediu)) radio.dizer(f);
  mostrarBox();
}
function ajustarBox(m: Partial<Pedido>): void { const q = corrida.eu; if (!q.pedido || q.estado !== 'pista') return; corrida.pedirBox({ ...q.pedido, ...m, litros: limitar(m.litros ?? q.pedido.litros, 0, 110) }); mostrarBox(); }

let preso = 0, relogioReal = 0;
function voltarPista(): void { const q = corrida.eu; if (q.carro.vx < 25 && !corrida.guiado(q)) corrida.resgatar(q); }
const sol = new THREE.Vector3();
function seguirSol(): void {
  // A sombra anda aos saltos do tamanho de um ponto do mapa, para a borda não tremer.
  const s = ceu.sun; if (!s?.castShadow) return; sol.copy(s.position).sub(s.target.position);
  const p = 92 / s.shadow.mapSize.x * 4, x = Math.round((eu.x + Math.sin(eu.rumo) * 16) / p) * p, z = Math.round((eu.z + Math.cos(eu.rumo) * 16) / p) * p;
  s.target.position.set(x, eu.y, z); s.position.copy(s.target.position).add(sol); s.target.updateMatrixWorld();
}
function guiar(): void {
  const q = corrida.eu, liga = estado === 'corrida' && corrida.opcoes.ajudas.linha && !robo && q.estado === 'pista' && !corrida.guiado(q) && !corrida.naVia(q); guia.visible = liga; if (!liga) return;
  const base = Math.floor(q.s / 5) * 5 + 10, p = corrida.pista;
  for (let i = 0; i < LINHA; i++) {
    const s = base + i * 5, m = p.mundo(s, corrida.tracado.lado(s)), d = s - q.s, alvo = corrida.tracado.veloz(s) * 0.86, freio = Math.sqrt(alvo * alvo + 2 * 26 * d), folga = freio - q.carro.vx;
    o3.position.set(m.x, m.y + 0.03, m.z); o3.rotation.set(0, m.rumo, 0); o3.scale.setScalar(1); o3.updateMatrix(); guia.setMatrixAt(i, o3.matrix); guia.setColorAt(i, cor.set(folga > 9 ? '#5fd35f' : folga > 1 ? '#f2c21a' : '#ff4030'));
  }
  guia.instanceMatrix.needsUpdate = true; guia.instanceColor!.needsUpdate = true;
}

/** Assoalho que raspa em alta velocidade, pneu que canta e poeira de quem sai da pista. */
function soltarEfeitos(dt: number): void {
  if (estado !== 'menu') for (const q of corrida.carros) {
    const c = q.carro, x = c.x, z = c.z, meu = q === corrida.eu; if (q.estado !== 'pista' || Math.hypot(x - eu.x, z - eu.z) > 70) continue;
    const y = corrida.pista.em(q.s).y, sn = Math.sin(c.rumo), cs = Math.cos(c.rumo), vx = sn * c.vx, vz = cs * c.vx, raspa = Math.sin(q.s * 0.061 + q.id * 1.7) + 0.7 * Math.sin(q.s * 0.173) + (q.mente.impulso ? 0.35 : 0) + limitar(-c.gFrente, 0, 4) * 0.2, fora = Math.abs(q.lado) - corrida.pista.largura / 2;
    if (c.vx > 58 && raspa > 0.95 && fora < 1.3 && corrida.ceu.agua < 0.15 && Math.random() < dt * 60) { if (meu && Math.random() < 0.09) som.raspar(); efeitos.faiscas(meu ? 6 : 3, x - sn * 2, y, z - cs * 2, vx, vz, meu); }
    if (c.vx > 6 && (c.escorrega > 0.28 || fora > 1.4) && Math.random() < dt * 34) { const l = Math.random() > 0.5 ? 0.75 : -0.75; efeitos.fumaca(x - sn * 1.7 + cs * l, y, z - cs * 1.7 - sn * l, vx, vz, Math.min(1, fora > 1.4 ? c.vx / 40 : c.escorrega * 1.4), fora > 1.4); }
  }
  efeitos.passar(dt, eu.x, eu.y, eu.z, eu.rumo, desenhista.domElement.height);
}
/** Cada equipe cuida do carro que está na vaga ou, se não há nenhum, do que vem chegando. */
function atender(dt: number): void {
  const p = corrida.pista, b = p.box;
  for (let k = 0; k < 6; k++) {
    const meus = corrida.carros.filter((q) => q.equipe === k), q = meus.find((x) => x.estado === 'box') ?? meus.find((x) => { const d = p.diferenca(x.s, 0); return x.pedido && !x.servido && d > b.ini - 60 && d < b.fim; });
    equipes3d!.passar(k, dt, !!q, q?.parada ?? null, q ? { x: q.carro.x, z: q.carro.z, rumo: q.carro.rumo, velho: q.pneus.composto, novo: (q.parada?.pedido ?? q.pedido)?.composto ?? null, asa: (q.parada?.pedido ?? q.pedido)?.asa ?? false } : null, rodas!);
  }
  equipes3d!.ver(game.camera);
}
/** Cada pneu no molhado joga água para trás; perto da câmera do jogador, menos, para ele enxergar. */
function borrifar(dt: number): void {
  const a = corrida.ceu.agua, noite = corrida.pista.dados.id === 'cidade' ? 1 : 0; if (a < 0.08 || estado === 'menu') return;
  for (const q of corrida.carros) {
    const c = q.carro, meu = q === corrida.eu; if (q.estado !== 'pista' || c.vx < 14 || Math.hypot(c.x - eu.x, c.z - eu.z) > 110) continue;
    const f = Math.min(1, a * 1.6) * Math.min(1, (c.vx - 10) / 45), sn = Math.sin(c.rumo), cs = Math.cos(c.rumo); if (Math.random() > dt * (leve ? 14 : modesta ? 40 : 60) * f) continue;
    const l = Math.random() > 0.5 ? 0.8 : -0.8; efeitos.borrifo(c.x - sn * 2.1 + cs * l, corrida.pista.em(q.s).y, c.z - cs * 2.1 - sn * l, sn * c.vx, cs * c.vx, f * (meu ? 0.55 : 1), noite);
  }
}
const NO_LUGAR = [0, 0, 0] as const;
const SOMBRA_DOS_BOXES = { serra: 1.75, litoral: 1.3, cidade: 1.1 } as const;
function mostrar(dt: number): void {
  const alfa = resto / PASSO, p = corrida.pista, b = p.box;
  rodas!.comecar(); const olho = game.camera.position;
  corrida.carros.forEach((q, i) => {
    const c = q.carro, a = antes[i]!, x = a.x + (c.x - a.x) * alfa, z = a.z + (c.z - a.z) * alfa, rumo = a.rumo + angulo(c.rumo - a.rumo) * alfa, e = p.em(q.s), k = q.parada, f = k?.fase, troca = !!k?.pedido.composto;
    const solto = estado === 'menu' && q === corrida.eu ? 1 - suave(0.15, 1, monta / 1.7) : 0;
    const naAsa = k?.pedido.asa ? k.t / Math.max(0.1, k.troca) : 0, ergue = k && troca ? (f === 'sobe' ? k.andamento : f === 'desce' ? 1 - k.andamento : f === 'espera' || f === 'verde' ? 0 : 1) * 0.09 : 0, roda = !troca ? 0 : f === 'tira' ? (k!.andamento < 0.12 ? 0 : -1) : f === 'poe' ? (k!.andamento > 0.9 ? 0 : -1) : 0;
    const j = (q.i + 1) % p.n, ladeira = ((p.y[j]! - p.y[q.i]!) / p.passo) * Math.cos(rumo - e.rumo);
    // Sem placa de vídeo, carro longe perde as rodas e depois some: são poucos pontos na tela e muita conta.
    const longe = leve && q !== corrida.eu ? Math.hypot(x - olho.x, z - olho.z) : 0; carros[i]!.grupo.visible = longe < 200;
    carros[i]!.passar({ x, y: e.y, z, rumo, ladeira, volante: c.volante, gFrente: c.gFrente, gLado: c.gLado, andou: c.vx * dt, dano: naAsa > 0.5 ? 0 : c.dano, bico: naAsa ? bicoNoAr(naAsa, b.lado) : solto ? [0, solto * 0.25, solto * 2.6] : NO_LUGAR, composto: k && f && ['aperta', 'desce', 'espera', 'verde'].includes(f) && k.pedido.composto ? k.pedido.composto : q.pneus.composto, alto: ergue + solto * 0.45, roda: longe > 60 ? -1 : solto ? solto * 1.7 : roda, freando: q.mente.frear > 0.1 || c.gFrente < -1 || (corrida.ceu.agua > 0.15 && corrida.tempo * 4 % 1 < 0.5), perto: !leve && (q === corrida.eu || Math.hypot(x - olho.x, z - olho.z) < 17) });
    if (q === corrida.eu) { eu.x = x; eu.y = e.y; eu.z = z; eu.rumo = rumo; eu.v = c.vx; eu.gFrente = c.gFrente; const fora = Math.abs(q.lado) - p.largura / 2; eu.irregular = fora > 0 && !(b.dentro(p.diferenca(q.s, 0)) && q.lado * b.lado > 0) ? (fora < 1.4 ? 0.6 : 1) : 0; }
  });
  // O olho se acostuma com a sombra do prédio dos boxes.
  const eq = corrida.eu, naSombra = b.dentro(p.diferenca(eq.s, 0)) && eq.lado * b.lado > b.afastado - 4 && p.diferenca(eq.s, 0) > b.vaga(0) - 40 && p.diferenca(eq.s, 0) < b.vaga(5) + 14, alvo = naSombra ? SOMBRA_DOS_BOXES[p.dados.id] : 1;
  desenhista.toneMappingExposure += (alvo - desenhista.toneMappingExposure) * Math.min(1, dt * 1.6);
  atender(dt); rodas!.pronto(eu.v); borrifar(dt); soltarEfeitos(dt); clima.passar(dt, corrida.ceu, olho, naSombra && eq.lado * b.lado > b.afastado + 2); if (acabamento) { acabamento.gotas = naSombra || estado === 'menu' ? 0 : Math.max(corrida.ceu.chuva, corrida.ceu.agua > 0.2 && eu.v > 30 ? 0.3 : 0); acabamento.passar(dt); }
  seguirSol(); guiar(); mostrarFantasma(); cena!.passar(dt, olho, corrida.eu.s);
}

const direita = new THREE.Vector3(), distAntes = new Map<number, number>();
/** O que o motorista ouve: o próprio carro, o chão debaixo dele e os três rivais mais próximos. */
function soar(gas: boolean): void {
  const q = corrida.eu, c = q.carro, p = corrida.pista, olho = game.camera.position, fora = Math.abs(q.lado) - p.largura / 2, noChao = q.estado === 'pista' && fora > 0 && !corrida.naVia(q), largada = Math.abs(p.diferenca(q.s, 60)); direita.set(1, 0, 0).applyQuaternion(game.camera.quaternion);
  const rivais = corrida.carros.filter((x) => x !== q && x.estado !== 'fora').map((x) => { const dx = x.carro.x - olho.x, dz = x.carro.z - olho.z, d = Math.hypot(dx, dz), antes = distAntes.get(x.id) ?? d; distAntes.set(x.id, d); return { d, lado: (dx * direita.x + dz * direita.z) / (d + 0.01), giro: x.carro.rotacao, chega: (antes - d) * 60 }; }).sort((a, b) => a.d - b.d).slice(0, 3);
  som.passar({ giro: corrida.fase === 'luzes' ? 0.12 + (gas ? 0.5 : 0) : q.estado === 'box' ? 0.08 : c.rotacao, gas: corrida.guiado(q) || robo ? q.mente.acelerar : Number(gas), v: c.vx, escorrega: noChao ? 0 : c.escorrega, zebra: noChao && fora < 1.35 ? 1 : 0, terra: noChao && fora >= 1.35 ? 1 : 0, chuva: corrida.ceu.chuva, agua: corrida.ceu.agua, publico: Math.max(0.05, 1 - largada / 260), gasolina: q.parada && q.estado === 'box' && bombeia(q.parada) ? 1 : 0, limitador: q.estado === 'pista' && corrida.naVia(q) && c.vx > LIMITE_DA_VIA - 3 && c.vx < LIMITE_DA_VIA + 1.5, rivais });
}
game.onUpdate((real) => {
  if (!cena) return;
  const dt = Math.min(real, 0.1), i = game.input;
  if (estado === 'menu') { monta += dt; mostrar(dt); camera.vitrine(dt, eu, innerHeight > innerWidth ? 0 : 1.55); return; }
  if (i.pressed('camera')) camera.trocar();
  if (i.pressed('box')) alternarBox();
  if (i.pressed('volta')) voltarPista();
  preso = corrida.fase === 'correndo' && corrida.eu.estado === 'pista' && corrida.eu.carro.vx < 7 && !corrida.guiado(corrida.eu) && !corrida.naVia(corrida.eu) && corrida.eu.total === null ? preso + dt : 0; $('pista').hidden = preso < 2 || robo;
  if (i.pressed('sobe')) marcha = 1; if (i.pressed('desce')) marcha = -1;
  (['macio', 'medio', 'duro', 'inter', 'chuva'] as const).forEach((c, k) => { if (i.pressed(`Digit${k + 1}`)) ajustarBox({ composto: c }); });
  if (i.pressed('mais')) ajustarBox({ litros: (corrida.eu.pedido?.litros ?? 0) + 10 }); if (i.pressed('menos')) ajustarBox({ litros: (corrida.eu.pedido?.litros ?? 0) - 10 });
  // O motor não deixa um quadro valer mais que 1/15 s; sem placa de vídeo, isso poria a corrida em câmera lenta.
  const agora = performance.now(), passou = leve ? limitar((agora - relogioReal) / 1000, dt, 0.25) : dt; relogioReal = agora;
  resto = Math.min(resto + passou * (Number(busca.get('veloz')) || 1), (leve ? 0.25 : 0.1) * (Number(busca.get('veloz')) || 1));
  while (resto >= PASSO) {
    corrida.carros.forEach((q, k) => { const a = antes[k]!; a.x = q.carro.x; a.z = q.carro.z; a.rumo = q.carro.rumo; });
    corrida.passar(comando(PASSO), PASSO); resto -= PASSO; for (const e of corrida.eventos) reagir(e); if (corrida.opcoes.treino) gravar();
    // Quem foi reposto na pista aparece direto no lugar novo.
    corrida.carros.forEach((q, k) => { const a = antes[k]!; if (Math.hypot(q.carro.x - a.x, q.carro.z - a.z) > 1.6) { a.x = q.carro.x; a.z = q.carro.z; a.rumo = q.carro.rumo; if (q === corrida.eu) camera.cortar(q.carro.rumo); } });
  }
  mostrar(dt); eu.atras = i.down('atras'); const q = corrida.eu, c = q.carro;
  if (c.marcha !== marchaAntes) { if (c.marcha > marchaAntes) camera.trocouMarcha(); if (corrida.fase !== 'luzes') som.trocou(c.marcha > marchaAntes); marchaAntes = c.marcha; }
  if (q.estado === 'box') camera.servico(dt, eu, corrida.pista.box.lado); else if (corrida.fase === 'fim' && q.total !== null) { const w = corrida.pista.mundo(corrida.pista.projetar(eu.x, eu.z).s + 75, corrida.pista.box.lado * (corrida.pista.largura / 2 + 3.5)); camera.chegada(dt, eu, w); } else camera.passar(dt, eu);
  tela.passar(dt, corrida); ouvirBox(dt);
  soar(i.down('gas'));
  if (corrida.fase === 'fim' && estado === 'corrida') { if (demora === 0) tela.dizer(q.total === null ? 'Sem combustível' : 'Bandeirada!', 3); demora += dt; if (demora > (q.total === null ? 2.4 : 4.6)) { terminar(); som.calar(true); game.engine.stop(); } }
});

type Passo = 'abertura' | 'modos' | 'time' | 'inicio';
let passo: Passo = busca.has('direto') ? 'modos' : pedido('tela', ['abertura', 'modos', 'time', 'inicio'], 'abertura');
/** Mostra o resultado; no campeonato, soma e guarda os pontos. */
function terminar(): void {
  const r = corrida.classificacao(), eu = corrida.eu.id, lugar = r.findIndex((x) => x.id === eu) + 1; let podio = lugar <= 3 && corrida.eu.total !== null, nota = '', proximo = 'Correr de novo';
  abrir('fim'); tela.fim(r, eu);
  if (escolha.jogo === 'campeonato' && campeonato) {
    campeonato = camp.pontuar(campeonato, r.map((x) => x.id), r.filter((x) => x.total === null).map((x) => x.id)); const t = camp.tabela(campeonato), geral = t.findIndex((x) => x.id === eu) + 1, acabou = campeonato.etapa >= CIRCUITOS.length;
    if (acabou) { apagar('campeonato'); podio = geral <= 3; $('fim-titulo').textContent = geral === 1 ? 'Campeonato vencido!' : `${geral}º no campeonato`; nota = `Última etapa: ${lugar}º lugar.`; proximo = 'Novo campeonato'; } else { guardar('campeonato', campeonato); nota = `Você está em ${geral}º no campeonato. A próxima etapa é ${CIRCUITOS[campeonato.etapa]!.nome}.`; proximo = 'Próxima etapa'; }
    tela.pontos(t, eu);
  } else tela.pontos(null, eu);
  $('fim-nota').textContent = nota; $('de-novo').textContent = proximo; tela.festa(podio ? escolha.equipe : null); void som.musica(podio ? 'podio' : 'menu');
}
/** Depois do resultado: outra corrida, a etapa seguinte ou um campeonato novo. */
function seguir(): void { tela.festa(null); if (escolha.jogo !== 'campeonato') { correr(); return; } if (campeonato && campeonato.etapa >= CIRCUITOS.length) campeonato = null; irPara(campeonato ? 'inicio' : 'time'); }
function irPara(p: Passo): void { passo = p; if (p === 'inicio') monta = 0; if (p === 'inicio' && escolha.jogo === 'campeonato') { if (!campeonato || campeonato.etapa === 0) campeonato = camp.comecar(escolha.equipe, escolha.piloto); escolha = { ...escolha, equipe: campeonato.equipe, piloto: campeonato.piloto, circuito: CIRCUITOS[campeonato.etapa]!.id, composto: null }; } menu(); if (p === 'time') pintarEquipes(); arrumar(); }
/** Cada jogo mostra só o que se pode escolher nele. */
function arrumar(): void {
  const j = escolha.jogo, relogioLigado = j === 'relogio', andamento = campeonato && campeonato.etapa > 0; textos();
  for (const id of ['voltas', 'climas', 'pneus', 'tanques', 'reabastece']) $(id).hidden = relogioLigado || (id === 'tanques' && !escolha.reabastece); $('circuitos').hidden = j === 'campeonato'; $('etapa-agora').hidden = j !== 'campeonato';
  $('trocar').textContent = j === 'campeonato' && andamento ? 'Recomeçar campeonato' : 'Trocar equipe';
  if (campeonato) { const meu = idDoCarro(campeonato.equipe, campeonato.piloto); $('etapa-agora').replaceChildren(...CIRCUITOS.map((c, i) => { const s = document.createElement('span'), m = document.createElement('small'); s.className = i === campeonato!.etapa ? 'agora' : ''; m.textContent = i < campeonato!.etapa ? 'Corrida' : i === campeonato!.etapa ? c.hora : 'Depois'; s.append(c.nome, m); return s; })); $('nota-campeonato').textContent = andamento ? `Etapa ${campeonato.etapa + 1} de 3, com ${campeonato.pontos[meu]} pontos na ${equipe(campeonato.equipe).nome}.` : 'Três etapas, com pontos e progresso salvo.'; } else $('nota-campeonato').textContent = 'Três etapas, com pontos e progresso salvo.';
  const feitas = CIRCUITOS.flatMap((c) => { const f = melhorGuardada(c.id); return f ? [`${c.nome} ${relogio(f.tempo)}`] : []; }); $('nota-relogio').textContent = feitas.length ? `Suas melhores: ${feitas.join(', ')}.` : 'Sozinho na pista, contra o fantasma da sua melhor volta.';
}
function escolherJogo(j: Jogo): void { escolha = { ...escolha, jogo: j }; irPara(j === 'campeonato' && campeonato && campeonato.etapa > 0 ? 'inicio' : 'time'); }
/** Trocar de equipe no meio do campeonato apaga os pontos: pede um segundo toque. */
function trocar(): void {
  if (escolha.jogo === 'campeonato' && campeonato && campeonato.etapa > 0 && $('trocar').dataset.certeza !== 'sim') { $('trocar').dataset.certeza = 'sim'; $('trocar').textContent = 'Apagar os pontos e recomeçar?'; setTimeout(() => { delete $('trocar').dataset.certeza; if (passo === 'inicio') arrumar(); }, 4000); return; }
  delete $('trocar').dataset.certeza; if (escolha.jogo === 'campeonato') { campeonato = null; apagar('campeonato'); } irPara('time');
}
function abrir(e: typeof estado): void { estado = e; $('abertura').hidden = e !== 'menu' || passo !== 'abertura'; $('modos').hidden = e !== 'menu' || passo !== 'modos'; $('time').hidden = e !== 'menu' || passo !== 'time'; $('inicio').hidden = e !== 'menu' || passo !== 'inicio'; $('jogo').hidden = e === 'menu' || e === 'fim'; $('pausa').hidden = e !== 'pausa'; $('fim').hidden = e !== 'fim'; ($(e === 'pausa' ? 'continuar' : e === 'fim' ? 'de-novo' : passo === 'abertura' ? 'entrar' : passo === 'modos' ? 'modo-rapida' : passo === 'time' ? 'seguir' : 'correr') as HTMLButtonElement).focus({ preventScroll: true }); (document.activeElement as HTMLElement | null)?.blur(); }
const CEU: Readonly<Record<Cena, string>> = { sol: 'Sol o tempo todo.', nublado: 'Nuvens chegando, pode chover.', chega: 'Nuvens chegando, pode chover.', seca: 'Pista molhada, a chuva está parando.', chuva: 'Chuva do começo ao fim.' };
function correr(): void { if (estado !== 'menu') semear(); montar(); tela.festa(null); abrir('corrida'); som.abrir(); som.dormir(false); som.calar(false); void som.musica(escolha.circuito === 'cidade' ? 'noite' : 'corrida'); if (dedo) tela.dizer('Arraste o lado esquerdo da tela para virar', 4); game.engine.start(); }
function pausar(sim: boolean): void { if (sim ? estado !== 'corrida' : estado !== 'pausa') return; abrir(sim ? 'pausa' : 'corrida'); som.dormir(sim); if (sim) game.engine.stop(); else { game.input.endFrame(); game.engine.start(); } }
function menu(): void { semear(); montar(); $('previsao').textContent = CEU[corrida.ceu.cena]; tela.festa(null); abrir('menu'); som.dormir(false); som.calar(true); void som.musica('menu'); if (passo === 'abertura') game.engine.stop(); else game.engine.start(); }

let textos = (): void => {}, pintarEquipes = (): void => {};
function escolhas(): void {
  const muda = (m: Partial<Escolha>, refaz = true): void => { escolha = { ...escolha, ...m }; if (refaz) montar(); textos(); };
  textos = (): void => { $('corrida-titulo').textContent = equipe(escolha.equipe).nome; $('explica').textContent = AJUDAS[escolha.modo]!.texto; $('previsao').textContent = CEU[corrida.ceu.cena]; for (const [id, v] of [['pneus', corrida.eu.pneus.composto], ['circuitos', escolha.circuito]] as const) for (const x of $(id).querySelectorAll<HTMLElement>('[role=radio]')) x.setAttribute('aria-checked', String(x.dataset.v === v)); };
  pintarEquipes = () => cartazes(ESCOLHIVEIS, escolha.equipe, escolha.piloto, (e, p) => muda({ equipe: e, piloto: p })); pintarEquipes();
  opcoes('voltas', [3, 5, 10].map((v) => ({ v, nome: String(v) })), escolha.voltas, (v) => muda({ voltas: v }, false));
  opcoes('circuitos', CIRCUITOS.map((c) => { const p = geometria(c.id).pista, x1 = Math.max(...p.x), z1 = Math.max(...p.z); return { v: c.id, nome: c.nome, sub: `${(p.comprimento / 1000).toFixed(1).replace('.', ',')} km, ${c.hora.toLowerCase()}`, desenho: `M${Array.from({ length: Math.ceil(p.n / 6) }, (_, i) => `${(x1 - p.x[i * 6]!).toFixed(0)} ${(z1 - p.z[i * 6]!).toFixed(0)}`).join('L')}Z` }; }), escolha.circuito, (v) => muda({ circuito: v }));
  opcoes('ajudas', Object.entries(AJUDAS).map(([v, a]) => ({ v, nome: a.nome })), escolha.modo, (v) => muda({ modo: v }, false));
  opcoes('climas', [{ v: 'variavel', nome: 'Variável' }, { v: 'seco', nome: 'Seco' }, { v: 'chuva', nome: 'Chuva' }] as const, escolha.clima, (v) => muda({ clima: v, composto: null }));
  opcoes('radios', [{ v: 'completo', nome: 'Completo' }, { v: 'essencial', nome: 'Essencial' }, { v: 'desligado', nome: 'Desligado' }] as const, 'completo', (v: Radio) => { radio.modo = v; radio.limpar(); });
  opcoes('tanques', [{ v: 45, nome: 'Leve', sub: '45 L, 2 voltas' }, { v: 60, nome: 'Médio', sub: '60 L, 3 voltas' }, { v: 100, nome: 'Cheio', sub: '100 L, 5 voltas' }], escolha.litros, (v) => muda({ litros: v }, false));
  opcoes('pneus', pneus, corrida.eu.pneus.composto, (v) => muda({ composto: v }));
  opcoes('box-pneus', pneus, 'medio', (v) => ajustarBox({ composto: v })); textos();
}
const chave = (id: string, f: (liga: boolean) => void): void => $(id).addEventListener('click', () => { const v = $(id).getAttribute('aria-checked') !== 'true'; $(id).setAttribute('aria-checked', String(v)); f(v); });
chave('reabastece', (v) => { escolha = { ...escolha, reabastece: v }; $('tanques').hidden = !v; }); chave('mudo', (v) => som.mudo(!v));
// Quem pede menos movimento no sistema começa sem o borrão.
if (acabamento) { chave('borrao', (v) => { acabamento.borrao = v; }); if (matchMedia('(prefers-reduced-motion: reduce)').matches) $('borrao').click(); } else $('borrao').hidden = true;
for (const [id, f] of [['correr', correr], ['entrar', () => { som.abrir(); $<HTMLVideoElement>('filme').pause(); irPara('modos'); }], ['modo-rapida', () => escolherJogo('rapida')], ['modo-campeonato', () => escolherJogo('campeonato')], ['modo-relogio', () => escolherJogo('relogio')], ['voltar', () => irPara('modos')], ['seguir', () => irPara('inicio')], ['trocar', trocar], ['continuar', () => pausar(false)], ['refazer', correr], ['sair', () => irPara('modos')], ['de-novo', seguir], ['fim-sair', () => irPara('modos')], ['pausar', () => pausar(true)], ['lente', () => camera.trocar()], ['pedir', alternarBox], ['pista', voltarPista]] as const) $(id).addEventListener('click', () => { f(); ($(id) as HTMLButtonElement).blur(); });
$('box-litros').addEventListener('click', (e) => { const l = Number((e.target as HTMLElement).dataset.l); if (l) ajustarBox({ litros: (corrida.eu.pedido?.litros ?? 0) + l }); });
if (dedo) { document.body.classList.add('dedo'); document.querySelector<HTMLElement>('.teclas')!.hidden = true; }
if (game.input.touch) { $('toques').hidden = false; for (const b of document.querySelectorAll<HTMLElement>('#toques button')) { const c = b.dataset.tecla!; b.addEventListener('pointerdown', (e) => { e.stopPropagation(); b.setPointerCapture(e.pointerId); game.input.press(c); }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => game.input.release(c)); } }
addEventListener('keydown', (e) => { if (e.code === 'Escape' && !e.repeat) pausar(estado === 'corrida'); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pausar(true); som.dormir(true); } else if (estado !== 'pausa') som.dormir(false); });
const botoesDeMusica = document.querySelectorAll('.liga-musica'), porMusica = (v: boolean): void => { som.ligarMusica(v); for (const b of botoesDeMusica) b.setAttribute('aria-checked', String(v)); };
for (const b of botoesDeMusica) b.addEventListener('click', () => { const v = b.getAttribute('aria-checked') !== 'true'; porMusica(v); guardar('musica', v); }); if (buscar('musica') === 'false') porMusica(false);
if (matchMedia('(prefers-reduced-motion: reduce)').matches || leve) { $<HTMLVideoElement>('filme').removeAttribute('autoplay'); $<HTMLVideoElement>('filme').pause(); }
desenhista.domElement.addEventListener('webglcontextlost', () => { game.engine.stop(); som.calar(true); abrir('menu'); $('falha').hidden = false; $('falha').textContent = 'A placa de vídeo do aparelho parou. Recarregue a página para continuar.'; });
game.probe.register('corrida', () => ({ estado, fase: corrida.fase, volta: corrida.eu.volta, posicao: corrida.eu.posicao, v: corrida.eu.carro.vx, s: corrida.eu.s, leve, modesta, placa, circuito: escolha.circuito }));
const letra = (estilo: string): Promise<unknown> => document.fonts.load(`${estilo}800 20px "Saira Extra Condensed"`, '0A');
async function comecar(): Promise<void> {
  await Promise.all([carregarCarro(), carregarTexturas(), carregarMecanico(), letra('italic '), letra('')]);
  montar(); escolhas(); arrumar();
  if (busca.has('direto')) correr(); else irPara(passo);
  Object.assign(window, { pronto: true, jogo: { get corrida() { return corrida; }, game, som, camera, desenhista, passar: (n: number) => { for (let i = 0; i < n; i++) { corrida.passar(corrida.eu.mente, PASSO); } corrida.carros.forEach((q, k) => { antes[k] = { x: q.carro.x, z: q.carro.z, rumo: q.carro.rumo }; }); camera.cortar(corrida.eu.carro.rumo); }, idDoCarro } });
  for (const [id, t] of [['correr', 'Correr'], ['seguir', 'Escolher corrida'], ['entrar', 'Começar']] as const) { const b = $<HTMLButtonElement>(id); b.disabled = false; b.textContent = t; }
}
comecar().catch((e: unknown) => { console.error(e); abrir('menu'); $('correr').hidden = $('seguir').hidden = $('entrar').hidden = true; $('falha').hidden = false; $('falha').textContent = 'Um arquivo do jogo não carregou. Confira a internet e recarregue a página.'; });
