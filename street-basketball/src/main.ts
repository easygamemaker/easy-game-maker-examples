import * as THREE from 'three';
import { createFilmLook, createGame } from 'easy-game-maker/3d';
import { Movimentos } from './anim/movimentos.ts';
import { rebatida } from './cena/atleta.ts';
import { Camera, type Modo } from './cena/camera.ts';
import { Quadras } from './cena/quadras.ts';
import { aliviar, desenhaPorCpu, nomeDaPlaca, placaModesta } from './cena/placa.ts';
import { Tabela, criarBola } from './cena/quadra.ts';
import { Elenco, type Vivo } from './elenco.ts';
import { comandar } from './jogo/controle.ts';
import { DUPLAS, LOCAIS, dupla, rival } from './jogo/equipes.ts';
import { quandoSolta } from './jogo/gestos.ts';
import { novaCabeca, pensar, type Cabeca } from './jogo/ia.ts';
import { Partida, type Evento } from './jogo/partida.ts';
import { PASSO, limitar, type Lado } from './jogo/quadra.ts';
import { Roteiro, type Escalacao } from './roteiro.ts';
import { Tela } from './tela.ts';
import { Telas } from './telas.ts';

const busca = new URLSearchParams(location.search);
const desenhista = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
const placa = nomeDaPlaca(desenhista), leve = desenhaPorCpu(placa) || busca.has('leve'), modesta = placaModesta(placa) || busca.has('modesta');
const game = createGame({
  rendererFactory: () => desenhista, fov: 40, near: 0.2, far: 420, antialias: false, exposure: 1, background: '#c9d3d6',
  ...(leve ? { shadows: false, maxPixelRatio: 0.45 } : { quality: 'auto' as const, ...(modesta ? { maxPixelRatio: 0.9 } : {}) }),
  actions: { arremessar: ['KeyJ', 'Pad0'], passar: ['KeyK', 'Pad1'], roubar: ['KeyL', 'Pad2'], arrancar: ['ShiftLeft', 'ShiftRight', 'Pad5', 'Pad7'], camera: ['KeyC', 'Pad3'] },
});
game.engine.stop();
const tela = new Tela();
const quadras = new Quadras(game, { nitidez: Math.min(modesta ? 2 : 8, desenhista.capabilities.getMaxAnisotropy()), leve, modesta });
const tabelas: Readonly<Record<Lado, Tabela>> = { 1: new Tabela(1, !leve), [-1]: new Tabela(-1, !leve) };
game.add(tabelas[1].grupo); game.add(tabelas[-1].grupo);
const bola = criarBola(); game.add(bola);
const look = createFilmLook(game.engine, { quality: leve ? 'off' : 'on', antialias: 'fxaa' });
/** Os endereços com opções servem às ferramentas de teste. */
const pedida = { minha: DUPLAS.find((d) => d.id === busca.get('dupla'))?.id ?? 'alvorada', quadra: LOCAIS.find((l) => l.id === busca.get('quadra'))?.id ?? 'morro' } as const;
let jogo: Escalacao = { ...pedida, deles: rival(pedida.minha, pedida.quadra), nivel: 0.5, rivais: !busca.has('treino'), relogio: !busca.has('treino') };

/** Anel embaixo do atleta controlado e seta no parceiro. */
const anel = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.54, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3cf', transparent: true, opacity: 0.9, depthWrite: false }));
anel.renderOrder = 2; game.add(anel);

const guardada = ((): Modo | null => { try { const m = localStorage.getItem('street-camera'); return m === 'lateral' || m === 'atras' ? m : null; } catch { return null; } })();
const camera = new Camera(game.camera, guardada ?? (innerHeight > innerWidth ? 'atras' : 'lateral'));
function mudarCamera(): void { const m = camera.trocar(); try { localStorage.setItem('street-camera', m); } catch { /* sem armazenamento, a escolha vale só nesta partida */ } }

let vivos: Vivo[] = [];
let partida: Partida;
let cabecas: Cabeca[] = [];
let comigo = 0, jogando = false, resto = 0, lento = 0, pausaFinal = 0;
const bolaAntes = new THREE.Vector3(), bolaVista = new THREE.Vector3(), desvio = new THREE.Vector3(), jogador = new THREE.Vector3(), alvo = new THREE.Vector3(), v = new THREE.Vector3(), eixo = new THREE.Vector3();
let donoAntes = -1, passo = 0, bolaSaltou = false;

const som = (nome: string, gain: number, x = 0, vary = 0.05): void => void game.audio.play(nome, { gain, vary, pan: limitar((x - game.camera.position.x) / 14, -0.7, 0.7) });

function novaPartida(): void {
  partida = new Partida({ duplas: [dupla(jogo.minha).atletas, jogo.rivais ? dupla(jogo.deles).atletas : []], segundos: Number(busca.get('segundos')) || 120, semente: Number(busca.get('semente')) || Math.floor(Math.random() * 1e9), treino: !jogo.rivais || !jogo.relogio, contaTempo: jogo.relogio });
  cabecas = partida.atletas.map(novaCabeca);
  comigo = 0; resto = 0; donoAntes = -1; lento = 0; pausaFinal = 0;
  partida.atletas.forEach((a, i) => { const o = vivos[i]; if (o) { o.antes.set(a.x, 0, a.z); o.rumoAntes = a.rumo; } });
}

function reagir(e: Evento): void {
  const b = partida.bola;
  switch (e.tipo) {
    case 'cesta': {
      const lado: Lado = b.x > 0 ? 1 : -1, enterrada = e.jogada === 'enterrada';
      if (enterrada) tabelas[lado].cravar();
      som(enterrada ? 'enterrada' : 'rede', enterrada ? 1 : 0.7, b.x); som('torcida', enterrada || e.pontos === 3 ? 0.8 : 0.5, 0, 0.03);
      quadras.cenario?.gente.vibrar(enterrada || e.pontos === 3 ? 1.5 : 1);
      tela.dizer(enterrada ? 'Enterrada!' : e.pontos === 3 ? 'De três!' : e.jogada === 'bandeja' ? 'Bandeja!' : 'Caiu!');
      if (enterrada) camera.tremer(1);
      break;
    }
    case 'bate':
      if (e.onde === 'chao') som('quique', limitar(e.forca / 6, 0.12, 0.9), b.x, 0.06);
      else if (e.onde === 'aro') { som('aro', limitar(e.forca / 5, 0.2, 0.8), b.x); tabelas[b.x > 0 ? 1 : -1].bateu(e.forca); if (b.jogada) som('uuh', 0.25); }
      else if (e.onde === 'tabela') { som('tabela', limitar(e.forca / 6, 0.2, 0.8), b.x); tabelas[b.x > 0 ? 1 : -1].bateu(e.forca); }
      break;
    case 'toco': tela.dizer('Toco!'); som('pegar', 1, b.x); som('torcida', 0.45); quadras.cenario?.gente.vibrar(0.7); break;
    case 'roubo': case 'interceptou': tela.dizer('Roubou!', 0.9); som('pegar', 0.7, b.x); break;
    case 'empurrao': som('empurrao', 0.9, b.x); som('uuh', 0.5); camera.tremer(0.5); break;
    case 'fogo': tela.dizer('Pegando fogo!', 2); som('torcida', 0.9); break;
    case 'irregular': tela.dizer('Toco irregular: valeu', 1.6); break;
    case 'estouro': tela.dizer('Estourou o tempo'); som('buzina', 0.5); break;
    case 'prorrogacao': tela.dizer('Prorrogação', 2); som('buzina', 0.8); break;
    case 'acabou': som('buzina', 0.9); som('torcida', 0.9); quadras.cenario?.gente.vibrar(3); pausaFinal = 4.4; festa(); break;
    case 'rebote': case 'passe': som('pegar', 0.45, b.x); break;
    case 'salta': {
      som('tenis', 0.35, partida.atletas[e.quem]!.x);
      const a = partida.atletas[e.quem]!;
      if (a.gesto?.tipo === 'enterrada') { camera.enterrada(partida.ataque(a.time), (quandoSolta(a.gesto) + 0.55) / 0.8); lento = quandoSolta(a.gesto) + 0.25; }
      break;
    }
    default: break;
  }
}

/** O jogador controla quem tem a bola; na defesa, troca com o botão de passe. */
function escolherAtleta(): void {
  const dono = partida.dono();
  if (dono && dono.time === 0) comigo = dono.id;
  else if (partida.bola.modo === 'passe' && partida.atletas[partida.bola.destino]?.time === 0) comigo = partida.bola.destino;
  else if (game.input.pressed('passar')) comigo = partida.parceiro(partida.atletas[comigo]!)?.id ?? comigo;
}

const sozinho = busca.has('robo');
let toque = { arremessar: false, passar: false, roubar: false };
function umPasso(): void {
  vivos.forEach((o, i) => { const a = partida.atletas[i]!; o.antes.set(a.x, 0, a.z); o.rumoAntes = a.rumo; });
  bolaAntes.set(partida.bola.x, partida.bola.y, partida.bola.z);
  const i = game.input;
  const meu = comandar({ x: i.move.x, y: -i.move.y, arremessar: i.down('arremessar') || toque.arremessar, passar: i.down('passar') || toque.passar, roubar: i.down('roubar') || toque.roubar, arrancar: i.down('arrancar') }, camera.olhar);
  toque = { arremessar: false, passar: false, roubar: false };
  // Na defesa o botão de passe só troca de atleta.
  partida.passar(partida.atletas.map((a, k) => (k === comigo && !sozinho && jogando ? meu : pensar(partida, a, cabecas[k]!, a.time ? jogo.nivel : 0.55, PASSO))));
  const b = partida.bola;
  // Mudança maior que a velocidade explica: a imagem percorre a diferença em vez de cortar.
  if (Math.hypot(b.x - bolaAntes.x, b.y - bolaAntes.y, b.z - bolaAntes.z) > 0.12 + Math.hypot(b.vx, b.vy, b.vz) * PASSO * 1.5) { bolaAntes.set(b.x, b.y, b.z); bolaSaltou = true; }
  if (jogando) for (const e of partida.eventos) reagir(e);
}

/** Velocidade máxima da bola ao trocar de dono, em m/s. */
const VEM = 14;
function mostrarBola(dt: number, alfa: number): void {
  const b = partida.bola, dono = b.modo === 'mao' ? b.dono : -1;
  if (dono >= 0) alvo.copy(vivos[dono]!.anim.bola); else alvo.set(b.x, b.y, b.z).lerp(bolaAntes, 1 - alfa);
  // Troca de dono: a bola não pula, a diferença some em um décimo de segundo.
  if (dono !== donoAntes || (bolaSaltou && dono < 0)) { desvio.copy(bolaVista).sub(alvo); donoAntes = dono; }
  bolaSaltou = false;
  // Perto, um décimo de segundo; de longe, a bola vem na velocidade de um passe.
  const falta = desvio.length();
  if (falta > 1e-4) desvio.setLength(Math.max(falta * Math.exp(-dt * 12), falta - VEM * dt));
  alvo.add(desvio);
  v.copy(alvo).sub(bolaVista); bolaVista.copy(alvo); bola.position.copy(alvo);
  const d = Math.hypot(v.x, v.z);
  if (d > 1e-4) bola.rotateOnWorldAxis(eixo.set(v.z / d, 0, -v.x / d), dono >= 0 ? d * 3 : Math.min(d / 0.12, 0.3));
}

function medidor(): void {
  const a = partida.atletas[comigo]!, g = a.gesto;
  if (!g || g.tipo !== 'arremesso' || (g.feito && g.t > quandoSolta(g) + 0.25)) { tela.medir(0, 0, null, null); return; }
  const solta = quandoSolta(g) - 0.05;
  v.set(a.x, a.ficha.altura + 0.2, a.z).project(game.camera);
  tela.medir((v.x * 0.5 + 0.5) * innerWidth + 46, (-v.y * 0.5 + 0.5) * innerHeight - 20, a.mira.qualidade === null ? (g.t / solta) * 0.86 : medidaParada, a.mira.qualidade);
  if (a.mira.qualidade === null) medidaParada = (g.t / solta) * 0.86;
}
let medidaParada = 0;

game.onUpdate((real) => {
  if (!vivos.length) return;
  const dt = Math.min(real, 0.1);
  if (game.input.pressed('camera')) mudarCamera();
  for (const k of ['arremessar', 'passar', 'roubar'] as const) if (game.input.pressed(k)) toque = { ...toque, [k]: true };
  if (jogando && !sozinho) escolherAtleta();
  const defendendo = partida.timeDaBola() !== 0;
  if (defendendo) toque.passar = false;
  lento = Math.max(0, lento - dt);
  const ritmo = lento > 0 && lento < 0.75 ? 0.6 : 1, d = dt * ritmo;
  resto = Math.min(resto + d, 0.12);
  while (resto >= PASSO) { umPasso(); resto -= PASSO; }
  const alfa = resto / PASSO, dono = partida.bola.modo === 'mao' ? partida.bola.dono : -1, posse = partida.timeDaBola();
  vivos.forEach((o, i) => {
    const a = partida.atletas[i]!, longe = Math.hypot(partida.bola.x - a.x, partida.bola.z - a.z), solta = (partida.bola.modo === 'solta' || partida.bola.tocouAro) && longe < 1.5, chega = (partida.bola.modo === 'passe' && partida.bola.destino === i && longe < 3.2) || (solta && !a.gesto);
    o.anim.passar({ x: o.antes.x + (a.x - o.antes.x) * alfa, z: o.antes.z + (a.z - o.antes.z) * alfa, rumo: o.rumoAntes + Math.atan2(Math.sin(a.rumo - o.rumoAntes), Math.cos(a.rumo - o.rumoAntes)) * alfa, vx: a.vx, vz: a.vz, gesto: a.gesto, comBola: i === dono, marcando: posse !== null && posse !== a.time, receber: chega ? bolaVista : null, desce: tabelas[a.x > 0 ? 1 : -1].desceu() }, d);
  });
  mostrarBola(d, alfa);
  const eu = partida.atletas[comigo]!;
  jogador.set(eu.x, 0, eu.z);
  anel.position.set(eu.x, 0.02, eu.z); anel.visible = jogando && partida.fase !== 'fim'; (anel.material as THREE.MeshBasicMaterial).color.set(eu.quente ? '#ff7a1c' : '#fff3cf');
  camera.passar(dt, { jogador, bola: bolaVista, ataque: partida.ataque(posse ?? 0), retrato: innerHeight > innerWidth, aberto: partida.atletas.reduce((m, a) => Math.max(m, Math.abs(a.x - bolaVista.x)), 0) });
  for (const l of [1, -1] as const) {
    // Quem está pendurado puxa o aro e empurra a rede com a cabeça e os antebraços.
    const preso = partida.atletas.findIndex((a) => a.gesto?.pendura?.solta === null && a.x * l > 0);
    tabelas[l].passar(d, camera.tapada(l, jogador), bolaVista, preso < 0 ? [] : vivos[preso]!.anim.volumes(), preso < 0 ? 0 : 1);
  }
  quadras.cenario?.gente.passar(dt); quadras.cenario?.passar?.(dt);
  if (jogando) {
    // Passadas de quem está mais perto da câmera: o chiado do tênis nas freadas.
    passo -= dt; if (passo <= 0 && Math.hypot(eu.vx, eu.vz) > 4.6) { passo = 0.9 + Math.random() * 1.6; som('tenis', 0.12, eu.x, 0.15); }
    medidor();
    tela.passar(dt, { a: partida.placar[0], b: partida.placar[1], relogio: partida.relogio, posse: partida.posse, folego: eu.folego, defendendo, conta: jogo.relogio, comPosse: !partida.treino });
  }
  if (partida.fase === 'fim' && pausaFinal > 0) { pausaFinal -= dt; if (pausaFinal <= 0) terminar(); }
});

/** Depois da buzina a câmera vai até quem venceu. */
function festa(): void {
  const t = partida.placar[0] >= partida.placar[1] ? 0 : 1, a = partida.atletas.find((x) => x.time === t);
  if (a) camera.festejar(a);
}
function terminar(): void {
  jogando = false; anel.visible = false;
  const linhas = partida.atletas.map((a) => ({ nome: a.ficha.nome, dupla: dupla(a.time ? jogo.deles : jogo.minha), pontos: a.pontos, enterradas: a.enterradas, tocos: a.tocos, roubos: a.roubos }));
  roteiro.terminou([partida.placar[0], partida.placar[1]], linhas);
}

let elenco: Promise<Elenco> | null = null, pedido = 0;
const abrirElenco = (): Promise<Elenco> => Movimentos.abrir('./mov/movimentos.bin').then((m) => new Elenco(game, m)).catch((e: unknown) => { elenco = null; throw e; });
/** Ergue a quadra e escala as duplas. Um pedido mais novo cancela o resto do antigo. */
async function montar(e: Escalacao): Promise<void> {
  const meu = ++pedido;
  elenco ??= abrirElenco();
  const novos = await (await elenco).escalar([...dupla(e.minha).atletas, ...(e.rivais ? dupla(e.deles).atletas : [])]);
  if (meu !== pedido) return;
  rebatida.value = e.quadra === 'viaduto' ? 1.9 : 1;
  quadras.ir(e.quadra, look); jogo = e; vivos = novos;
  tela.times(dupla(e.minha), e.rivais ? dupla(e.deles) : null);
  novaPartida();
  if (leve) aliviar(game.scene);
  // Dois quadros escondidos preparam os materiais: a partida não engasga ao abrir.
  game.engine.step(PASSO); game.engine.step(PASSO); novaPartida();
}

const nomes = ['quique', 'aro', 'tabela', 'rede', 'enterrada', 'tenis', 'pegar', 'empurrao', 'torcida', 'uuh', 'murmurio', 'buzina'];
const musicas = LOCAIS.map((l) => `musica-${l.id}`);
let sons: Promise<unknown> | null = null, tocando: AudioBufferSourceNode[] = [], silencio = false;
function calar(): void { for (const f of tocando) f.stop(); tocando = []; }
function tocar(): void {
  calar();
  if (!jogando) return;
  tocando = [game.audio.play(`musica-${jogo.quadra}`, { gain: 0.3, loop: true }), game.audio.play('murmurio', { gain: 0.35, loop: true })].filter((f) => f instanceof AudioBufferSourceNode);
}
function comecar(): void {
  novaPartida(); camera.festejar(null); jogando = true; game.engine.start();
  sons ??= game.audio.load(Object.fromEntries([...nomes, ...musicas].map((n) => [n, `./som/${n}.mp3`])));
  void sons.then(tocar);
}
const palco = {
  montar, comecar,
  pausar: (sim: boolean): void => { game.audio.mute(sim || silencio); if (sim) game.engine.stop(); else game.engine.start(); },
  sair: (): void => { jogando = false; pausaFinal = 0; calar(); game.engine.stop(); },
  mudo: (sim: boolean): void => { silencio = sim; },
};
/** Dentro de uma página que bloqueia o armazenamento, até ler `localStorage` falha: cada acesso é feito na hora. */
const guarda = { getItem: (k: string) => localStorage.getItem(k), setItem: (k: string, v: string) => localStorage.setItem(k, v), removeItem: (k: string) => localStorage.removeItem(k) };
const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
const telas = new Telas({ dupla: jogo.minha, quadra: jogo.quadra, nivel: 0.5, rivais: true, relogio: true }, !leve && !parado), roteiro = new Roteiro(palco, telas, guarda);
addEventListener('keydown', (e) => { if (e.code === 'Escape' && !e.repeat) roteiro.escapar(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) roteiro.pausar(); });
// Sem isto, a queda da placa de vídeo deixa uma tela branca para sempre. O progresso já está guardado.
desenhista.domElement.addEventListener('webglcontextlost', () => { palco.sair(); telas.falha('A placa de vídeo do aparelho parou. Recarregue a página para continuar; seu campeonato está guardado.'); });
tela.aoMudarCamera(mudarCamera);
if (game.input.touch) tela.toques((c) => game.input.press(c), (c) => game.input.release(c));
game.probe.register('partida', () => ({ tela: telas.atual, placar: partida?.placar, fase: partida?.fase, resta: partida?.relogio, comigo, dono: partida?.bola.dono, camera: camera.modo, leve, modesta, placa, ...jogo, etapa: roteiro.camp?.placares.length ?? 0 }));
roteiro.inicio();
/** Partida direta, sem passar pelas telas: só para as ferramentas. */
const direto = (): void => { telas.abrir('jogo'); comecar(); };
if (busca.has('direto') || sozinho) montar(jogo).then(() => Object.assign(window, { pronto: true }), (e: unknown) => telas.falha(String(e)));
Object.assign(window, { jogo: { get partida() { return partida; }, get vivos() { return vivos; }, camera, comecar: direto, game, bola, quandoSolta } });
