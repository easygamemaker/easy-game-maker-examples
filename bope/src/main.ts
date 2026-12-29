import * as THREE from 'three';
import { Spring, createFilmLook, createGame, createPhysics, createShake, firstPerson, math, models } from 'easy-game-maker/3d';
import { criarArma, type ArmaViva } from './arma';
import { criarBoneco, criarFuzil, type Boneco } from './atores';
import { criarBotijoes } from './botijoes';
import { criarEfeitos, vetor } from './efeitos';
import { ALCANCE_FACA, PRESSA_FACA, alvoDaFaca, golpear, guardada, novaFaca, novaMao, novoPedido, ouvirTroca, passarFaca, passarMao, podeGolpear, podeUsar, trocar } from './faca';
import { criarFacaViva, type FacaViva } from './facaViva';
import { criarClarao } from './fogo';
import { construirMorro } from './morro';
import { criarPaletas } from './materiais';
import { FASES, FASE_FINAL, LOOK_NEUTRO, NEVOA, criarLuz } from './niveis';
import { aliviar, desenhaPorCpu, nomeDaPlaca, placaModesta } from './placa';
import { barrar, noChao, passarAltura, pedirPulo } from './pulo';
import { normalNa, raioPiso } from './superficie';
import { criarTela } from './tela';
import {
  DANO_CHEFE, DANO_INIMIGO, OLHO, OLHO_AGACHADO, PASSO, PENTE, PORTE_CHEFE, RAIO_JOGADOR, VIDA_CHEFE, acertar, acertarBotijao, atingir, atirar, chanceDeAcerto, chao, cortar, danoDaExplosao, direcao, estourar, explodirInimigo, ferir,
  maisPerto, municiar, novaMissao, novosBotijoes, novoFuzil, novoInimigo, novoJogador, passarFuzil, passarInimigo, passarJogador, passarMissao,
  podeAtirar, podeRecarregar, recarregar, sorteio, type Inimigo, type Ponto,
} from './logica';
import { TURNOS, alvosDe, type Turno } from './turnos';
import { criarVento } from './vento';

const busca = new URLSearchParams(location.search);
const FOV = 74;
const FOV_MIRA = 48;
const ALCANCE = 140;

const tela = criarTela();
const desenhista = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
/** Sem placa de vídeo: uma fase só, materiais simples, menos pontos e nada desenhado atrás da abertura. */
const placa = nomeDaPlaca(desenhista);
const leve = desenhaPorCpu(placa);
/** Placa integrada: menos pontos, manchas mais simples e sombras refeitas a cada três quadros. */
const modesta = placaModesta(placa);
const QUADROS_POR_SOMBRA = 3;
/** Pontos por ponto da tela numa placa integrada: a cena completa a 60 quadros por segundo, um pouco menos nítida. */
const PONTOS_MODESTA = 0.75;
const game = createGame({
  rendererFactory: () => desenhista,
  ...(leve ? { shadows: false, maxPixelRatio: 0.4 } : { quality: 'auto' as const, ...(modesta ? { maxPixelRatio: PONTOS_MODESTA } : {}) }),
  background: '#aeb6bd',
  fov: FOV,
  near: 0.06,
  far: 420,
  antialias: false,
  exposure: 1,
  actions: { reload: ['KeyR'], mirar: ['Mouse2', 'KeyF'], crouch: ['KeyC'], trocar: ['KeyQ'], restart: [] },
});
if (leve) {
  game.engine.stop();
  tela.semVideo();
}
game.engine.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// --- Mundo --------------------------------------------------------------------------------

const morro = construirMorro(modesta);
game.add(morro.grupo);
const luz = criarLuz(game, !leve);
const paletas = criarPaletas(Math.min(modesta ? 2 : 16, game.renderer.capabilities.getMaxAnisotropy()), { leve, modesta });
const efeitos = criarEfeitos(game);
let botijoes = novosBotijoes();
const vistaBotijoes = criarBotijoes(botijoes);
game.add(vistaBotijoes.grupo);

const mundo = createPhysics();
for (const c of morro.caixas) mundo.addBox({ min: [c.min.x, c.min.y, c.min.z], max: [c.max.x, c.max.y, c.max.z] });
const corpo = mundo.addBody({ radius: RAIO_JOGADOR, height: 1.8, position: [0, RAIO_JOGADOR, 8], gravityScale: 0 });
const controle = firstPerson(game.engine, game.input, { body: corpo, speed: 3.7, sprintSpeed: 6, jump: 0, eyeHeight: OLHO, position: [0, OLHO, 8], lockOnClick: !game.input.touch });

// A câmera pende de um suporte: recuo, tremor e agachar não brigam com o controle, que reescreve a câmera.
const suporte = new THREE.Object3D();
controle.object.add(suporte);
suporte.add(game.camera);
const tremor = createShake(suporte, { decay: 9, frequency: 34 });

// --- Arma, em cena e câmera próprias: não entra na parede e não some na névoa ---------------

const cenaDaArma = new THREE.Scene();
const olhoDaArma = new THREE.PerspectiveCamera(54, 16 / 9, 0.01, 10);
const solDaArma = new THREE.DirectionalLight('#ffffff', 0);
const claraoNaArma = new THREE.PointLight('#ffb066', 0, 3);
const luzPlana = new THREE.HemisphereLight('#eef3f7', '#77726b', 2.6);
/** À noite a lanterna do fuzil ilumina o que está à frente. */
const lanterna = new THREE.SpotLight('#dfe9ff', 20, 42, 0.5, 0.8, 0.85);
lanterna.position.set(0.16, -0.12, 0);
lanterna.target.position.set(0, 0, -10);
lanterna.visible = false;
game.camera.add(lanterna, lanterna.target);
cenaDaArma.add(olhoDaArma, solDaArma, solDaArma.target, claraoNaArma, luzPlana);

const look = createFilmLook(game.engine, { quality: leve ? 'off' : 'on', antialias: 'fxaa', heightFog: { ...NEVOA, sun: luz.ceu.sun }, overlay: { scene: cenaDaArma, camera: olhoDaArma } });

// --- Estado -------------------------------------------------------------------------------

let fuzil = novoFuzil();
let faca = novaFaca();
let [mao, pedido] = [novaMao(), novoPedido()];
let altura = noChao(8);
let jogador = novoJogador();
let missao = novaMissao();
let inimigos: readonly Inimigo[] = [];
let acaso = sorteio(7);
let proximoId = 1;
let tempo = 0;
let resto = 0;
let jogando = false;
const FASE_LEVE = 1;
let faseAtual = FASE_FINAL;
let abatidos = 0;
let turno = 0;
/** Troca de fase em andamento: segundos desde que a tela começou a escurecer. */
let passagem: { tempo: number; trocou: boolean; pronta: boolean } | null = null;
/** Segundos até a tela de vitória, para a queda do último ser vista. */
let despedida = 0;
let agachar = 0;
let passoAnterior = 0;
let exposto = 1;
const bonecos = new Map<number, Boneco>();
// O coice que a câmera sente; o da arma vive em arma.ts.
const recuo = { sobe: new Spring({ stiffness: 210, damping: 19 }), lado: new Spring({ stiffness: 220, damping: 17 }), baixa: new Spring({ stiffness: 190, damping: 20 }) };

const olho = new THREE.Vector3();
const frente = new THREE.Vector3();
const direita = new THREE.Vector3();
const ponto = new THREE.Vector3();
const v = new THREE.Vector3();
const plano = (p: THREE.Vector3): Ponto => ({ x: p.x, y: p.y, z: p.z });
const luzDoTiro = new THREE.PointLight('#ffb066', 0, 14, 1.6);
game.add(luzDoTiro);

interface Pecas {
  readonly fuzil: ReturnType<typeof criarFuzil>;
  readonly arma: ArmaViva;
  readonly faca: FacaViva;
  readonly chefe: Boneco;
  novoBoneco(): Boneco;
}
let pecas: Pecas | null = null;
const reserva: Boneco[] = [];
const chamas = new Map<Boneco, { clarao: ReturnType<typeof criarClarao>; vida: number }>();
/** Uma luz só para clarões e explosões: a última acesa ganha. */
let apaga = 420;

function mudarFase(n: number): void {
  const fase = FASES[n];
  // No modo leve a fase escolhida na carga não muda: os materiais dela foram trocados pelos simples.
  if (!fase || (leve && jogando)) return;
  faseAtual = n;
  vestirFase();
}

function vestirFase(): void {
  const fase = FASES[faseAtual] ?? FASES[0];
  morro.vestir(paletas[fase.acabamento], fase.detalhe);
  luz.aplicar(fase);
  look.set(fase.sol ? luz.hora.look : LOOK_NEUTRO);
  look.setFog({ ...luz.hora.nevoa, density: fase.nevoa ? luz.hora.nevoa.density : 0 });
  lanterna.visible = luz.hora.escuro && fase.sol;
  cenaDaArma.environment = game.scene.environment;
  cenaDaArma.environmentIntensity = luz.hora.escuro ? 0.5 : 0.9;
  luzPlana.visible = !fase.sol;
  pecas?.fuzil.fase(fase);
  pecas?.faca.fase(fase);
  vistaBotijoes.fase(fase);
  for (const b of [...bonecos.values(), ...reserva, ...(pecas ? [pecas.chefe] : [])]) b.fase(fase);
  tela.fase(faseAtual);
  // Vestir devolve os materiais realistas: sem placa, troca de novo pelos simples.
  if (leve) aliviar(game.scene, cenaDaArma);
}

// --- Som ----------------------------------------------------------------------------------

/** Som vindo de um lugar: lado pela posição na tela, longe mais baixo, abafado e atrasado. */
function somEm(nome: string, p: Ponto, gain: number, vary = 0.05): void {
  v.set(p.x, p.y, p.z).sub(olho);
  const longe = v.length();
  const pan = longe > 0.1 ? v.normalize().dot(direita) * 0.8 : 0;
  game.audio.play(nome, { vary, pan, gain: gain / (1 + longe * 0.06), cutoff: Math.max(900, 15000 - longe * 330), delay: longe / 340 });
}
const vento = criarVento(game.audio);
const som = (nome: string, gain: number, vary = 0.05): void => void game.audio.play(nome, { gain, vary });

// --- Tiro ---------------------------------------------------------------------------------

function dispararFuzil(): void {
  if (!pecas) return;
  fuzil = atirar(fuzil);
  const { mira } = pecas.arma;
  const solto = Math.min(1, corpo.velocity.length() / 6) * 0.025 + (altura.noAr ? 0.03 : 0);
  const aberto = math.lerp(0.02 + solto, altura.noAr ? 0.02 : 0.0015, mira);
  const angulo = acaso() * Math.PI * 2;
  const raio = Math.sqrt(acaso()) * aberto;
  const cima = v.crossVectors(direita, frente);
  const dir = frente.clone().addScaledVector(direita, Math.cos(angulo) * raio).addScaledVector(cima, Math.sin(angulo) * raio).normalize();
  const [o, d] = [plano(olho), plano(dir)];
  const parede = Math.min(maisPerto(o, d, morro.caixas), raioPiso(o, d, ALCANCE));

  let alvo: { i: Inimigo; parte: 'cabeca' | 'corpo'; distancia: number } | null = null;
  for (const i of inimigos) {
    const a = acertar(o, d, i);
    if (a && a.distancia < Math.min(parede, alvo?.distancia ?? Infinity)) alvo = { i, ...a };
  }
  let gas = -1;
  let ateGas = Math.min(parede, alvo?.distancia ?? Infinity);
  botijoes.forEach((b, n) => {
    const t = acertarBotijao(o, d, b);
    if (t < ateGas) [gas, ateGas] = [n, t];
  });
  const fim = olho.clone().addScaledVector(dir, Math.min(ateGas, ALCANCE));
  const cano = olho.clone().addScaledVector(frente, 0.7).addScaledVector(direita, 0.13 * (1 - mira)).addScaledVector(cima, -0.1);
  if (acaso() < 0.3) efeitos.risco(cano, fim);

  if (gas >= 0) explodir(gas);
  else if (alvo) {
    const { i, parte } = alvo;
    const depois = atingir(i, parte);
    inimigos = inimigos.map((x) => (x.id === i.id ? depois : x));
    efeitos.acerto(fim, frente);
    somEm('acerto', i.pos, 0.4);
    tela.acerto(depois.estado === 'morto');
    aoFerir(i, depois);
  } else if (parede < ALCANCE) {
    const n = normalNa(plano(fim), morro.caixas);
    efeitos.impacto(fim, n);
    somEm('impacto', plano(fim), 0.4, 0.12);
  }

  recuo.sobe.impulse(math.lerp(0.62, 0.36, mira));
  recuo.lado.impulse((acaso() - 0.45) * 0.55);
  tremor.add(0.007);
  pecas.arma.tiro(acaso);
  efeitos.bafo(cano, frente);
  v.copy(olho).addScaledVector(frente, 1.2);
  acender(v, 26, 420);
  look.glowFog(v, { color: '#ffa04d', intensity: 2.2, radius: 2.2 });
  som('tiro', 0.75, 0.04);
}

/** Acende a luz do mundo em um ponto; `cai` é quanto ela perde por segundo. */
function acender(p: THREE.Vector3, forca: number, cai: number): void {
  luzDoTiro.position.copy(p);
  luzDoTiro.intensity = forca;
  luzDoTiro.distance = forca > 100 ? 34 : 14;
  apaga = cai;
}

function explodir(qual: number): void {
  const r = estourar(botijoes, qual);
  botijoes = r.botijoes;
  vistaBotijoes.mostrar(botijoes);
  for (const centro of r.centros) {
    const p = vetor(centro).setY(centro.y + 0.3);
    efeitos.explosao(p);
    const antes = inimigos;
    inimigos = antes.map((i) => explodirInimigo(i, centro));
    const depois = inimigos;
    const caidos = abatidos;
    antes.forEach((i, n) => aoFerir(i, depois[n] ?? i));
    if (abatidos > caidos) tela.acerto(true);
    const pes = { ...plano(corpo.position), y: altura.y };
    jogador = ferir(jogador, danoDaExplosao(centro, pes));
    const longe = p.distanceTo(olho);
    const forca = 1 / (1 + longe * 0.09);
    tremor.add(0.16 * forca);
    recuo.sobe.impulse(1.5 * forca);
    pecas?.arma.tranco(1.4 * forca, acaso() < 0.5 ? -1 : 1);
    acender(p.clone().setY(p.y + 1.1), 420, 620);
    look.glowFog(p, { color: '#ff9a4a', intensity: 11, radius: 8 });
    somEm('explosao', centro, 1.7, 0.06);
  }
}

// --- Inimigos -----------------------------------------------------------------------------

const oTurno = (): Turno => TURNOS[turno] ?? (TURNOS[0] as Turno);

/** O que vem depois de um acerto: contar a queda, recolher munição e chamar os reforços do chefão. */
function aoFerir(antes: Inimigo, depois: Inimigo): void {
  if (antes.estado !== 'morto' && depois.estado === 'morto') {
    abatidos += 1;
    fuzil = municiar(fuzil, 10);
    somEm('queda', depois.pos, depois.chefe ? 1 : 0.55);
    if (depois.chefe) tela.objetivo('O Alemão caiu. Limpe o alto');
    return;
  }
  if (depois.etapa === antes.etapa) return;
  somEm('grito', depois.pos, 1.5);
  fuzil = municiar(fuzil, PENTE);
  for (let e = antes.etapa; e < depois.etapa; e++)
    for (const { nasce: [x, z], posto: [px, pz] } of oTurno().reforcos[e] ?? []) nascer({ x, y: chao(z), z }, { x: px, y: chao(pz), z: pz });
}

function nascer(nasce: Ponto, posto: Ponto, chefe = false): void {
  if (!pecas) return;
  const i = novoInimigo(proximoId++, nasce, posto, { vigor: oTurno().vigor, chefe });
  inimigos = [...inimigos, i];
  if (chefe) somEm('grito', nasce, 1.8);
  const b = chefe ? pecas.chefe : (reserva.pop() ?? pecas.novoBoneco());
  b.reiniciar();
  b.raiz.visible = true;
  b.fase(FASES[faseAtual] ?? FASES[0]);
  bonecos.set(i.id, b);
}

function atirarNoJogador(i: Inimigo): void {
  const b = bonecos.get(i.id);
  if (!b) return;
  const de = b.boca.getWorldPosition(new THREE.Vector3());
  const { distancia } = direcao(plano(de), plano(olho));
  const acertou = acaso() < chanceDeAcerto(distancia, corpo.velocity.length() > 4.5, agachar > 0.5) * i.vigor.pontaria;
  const erro = acertou ? 0 : 0.5 + acaso() * 0.8;
  const lado = acaso() < 0.5 ? -1 : 1;
  const para = olho.clone().addScaledVector(direita, lado * erro);
  para.y += acertou ? -0.15 : (acaso() - 0.4) * 0.7;
  const adiante = para.clone().add(para.clone().sub(de).normalize().multiplyScalar(10));
  efeitos.risco(de, acertou ? para : adiante);
  const c = chamas.get(b);
  if (c) {
    c.vida = 1;
    c.clarao.sortear(0.75, acaso);
  }
  if (luzDoTiro.intensity < 60) acender(de, 30, 420);
  look.glowFog(de, { color: '#ffa04d', intensity: 5, radius: 3 });
  somEm('tiro_longe', i.pos, 0.9, 0.07);
  if (!acertou) {
    game.audio.play('zunido', { gain: 0.3, vary: 0.1, pan: lado * 0.7 });
    return;
  }
  jogador = ferir(jogador, i.chefe ? DANO_CHEFE : DANO_INIMIGO);
  tremor.add(0.03);
  pecas?.arma.tranco(0.5, lado);
  recuo.lado.impulse(lado * 0.6);
  som('dano', 0.35, 0.08);
}

// --- Partida ------------------------------------------------------------------------------

function reiniciar(z = 8, semente = 7): void {
  for (const b of bonecos.values()) {
    b.raiz.visible = false;
    if (b !== pecas?.chefe) reserva.push(b);
  }
  bonecos.clear();
  inimigos = [];
  fuzil = novoFuzil();
  faca = novaFaca();
  mao = novaMao();
  pedido = novoPedido();
  altura = noChao(z);
  tela.arma('fuzil');
  jogador = novoJogador();
  missao = novaMissao();
  acaso = sorteio(semente);
  [abatidos, tempo, resto, passoAnterior, agachar] = [0, 0, 0, 0, 0];
  pecas?.arma.reiniciar();
  pecas?.faca.reiniciar();
  botijoes = novosBotijoes();
  vistaBotijoes.mostrar(botijoes);
  luzDoTiro.intensity = 0;
  corpo.position.set(0, chao(z) + RAIO_JOGADOR, z);
  corpo.velocity.set(0, 0, 0);
  controle.setLook(0, 0.02);
  efeitos.limpar();
  despedida = 0;
  tela.chefe(null);
  tela.objetivo(oTurno().setores[0]?.nome ?? '');
}

/** Põe o morro na hora do dia da fase `n`. */
function mudarTurno(n: number): void {
  turno = n;
  luz.mudarHora(n);
  vestirFase();
  const t = oTurno();
  tela.turno(`Fase ${n + 1} de ${TURNOS.length} · ${t.nome}`, t.hora);
}

function seguirPara(n: number): void {
  const t = TURNOS[n];
  if (!t) return;
  passagem = { tempo: 0, trocou: false, pronta: false };
  tela.chefe(null);
  tela.passagem({ acima: `Fase ${n + 1} de ${TURNOS.length}`, nome: t.nome, resumo: t.resumo });
}

/** Com a tela coberta, põe um inimigo e o chefão na frente da câmera: a placa os prepara antes da luta. */
function posar(sim: boolean): void {
  const modelos = [reserva.at(-1), pecas?.chefe];
  modelos.forEach((b, n) => {
    if (!b) return;
    b.raiz.visible = sim;
    if (sim) b.raiz.position.set(n - 0.5, chao(4), 4);
  });
}

const ESCURECE = 0.9;
const LEITURA = 3.4;
/** Escurece, troca a hora do dia com a tela coberta e só clareia com tudo preparado na placa. */
function passarPassagem(dt: number): void {
  if (!passagem) return;
  const p = passagem;
  p.tempo += dt;
  if (!p.trocou && p.tempo >= ESCURECE) {
    p.trocou = true;
    mudarTurno(turno + 1);
    reiniciar();
    posar(true);
    const preparar = emEnsaio ? Promise.resolve() : game.renderer.compileAsync(game.scene, game.camera);
    void Promise.resolve(preparar).catch((e: unknown) => console.warn('preparo', e)).then(() => (p.pronta = true));
  }
  if (p.tempo < LEITURA || !(p.pronta || emEnsaio)) return;
  passagem = null;
  posar(false);
  tela.passagem(null);
}

/** O navegador pode recusar prender o mouse (logo depois do Esc, por exemplo): o próximo clique tenta de novo. */
function prenderMouse(): void {
  void Promise.resolve(game.engine.canvas.requestPointerLock()).catch(() => undefined);
}

function comecar(): void {
  if (jogando) return;
  if (venceuTudo) mudarTurno(0);
  venceuTudo = false;
  reiniciar();
  jogando = true;
  tela.jogando();
  if (leve) game.engine.start();
  if (!game.input.touch) prenderMouse();
  vento.soprar();
}

let venceuTudo = false;
function acabar(venceu: boolean): void {
  jogando = false;
  venceuTudo = venceu;
  vento.calar();
  if (leve) game.engine.stop();
  game.input.exitPointerLock();
  const placar = `${abatidos} de ${alvosDe(oTurno())} alvos em ${Math.floor(tempo / 60)}min${String(Math.floor(tempo % 60)).padStart(2, '0')}s.`;
  tela.fim(venceu ? 'Morro limpo' : 'Você caiu', venceu ? `O Alemão caiu. ${placar}` : `Fase ${turno + 1}, ${oTurno().nome}: ${placar}`, venceu ? 'Jogar de novo' : `Tentar a fase ${turno + 1} de novo`);
}

function passoFixo(): void {
  // Um botijão pode levar o jogador junto com o último alvo: morto não vence.
  if (jogador.vida <= 0) return acabar(false);
  tempo += PASSO;
  jogador = passarJogador(jogador, PASSO);
  fuzil = passarFuzil(fuzil, PASSO);
  // Sem nenhuma bala a fase não teria saída: resta sempre um pente.
  if (fuzil.pente === 0 && fuzil.reserva === 0) fuzil = municiar(fuzil, PENTE);
  if (despedida > 0) {
    despedida -= PASSO;
    if (despedida <= 0) return acabar(true);
  }
  const vivos = inimigos.filter((i) => i.estado !== 'morto').length;
  const m = passarMissao(missao, corpo.position.z, vivos, PASSO, oTurno().setores);
  missao = m.missao;
  for (const n of m.nascem) nascer(n.nasce, n.posto, n.chefe);
  if (m.evento === 'comecou') tela.objetivo(oTurno().setores[missao.setor]?.nome ?? '');
  if (m.evento === 'limpou') tela.objetivo('Limpo. Siga em frente, morro acima');
  if (m.evento === 'venceu') {
    tela.objetivo('Morro limpo');
    if (turno < TURNOS.length - 1) return seguirPara(turno + 1);
    despedida = 2.8;
  }

  const visto = plano(olho);
  const atiradores: Inimigo[] = [];
  inimigos = inimigos.map((i) => {
    const p = passarInimigo(i, visto, morro.caixas, acaso, PASSO);
    if (p.atirou) atiradores.push(p.inimigo);
    return p.inimigo;
  });
  for (const i of atiradores) atirarNoJogador(i);
  const chefao = inimigos.find((i) => i.chefe && i.estado !== 'morto');
  tela.chefe(chefao ? chefao.vida / VIDA_CHEFE : null);
  if (jogador.vida <= 0) acabar(false);
}

function usarFuzil(): void {
  if (mao.arma !== 'fuzil') return;
  if (game.input.pressed('reload') && podeUsar(mao) && podeRecarregar(fuzil)) {
    fuzil = recarregar(fuzil);
    som('recarga', 0.6, 0);
  }
  if (soltar || !game.input.down('fire') || estaCorrendo() || !podeUsar(mao)) return;
  if (podeAtirar(fuzil)) dispararFuzil();
  else if (fuzil.pente === 0 && podeRecarregar(fuzil)) {
    som('vazio', 0.4);
    fuzil = recarregar(fuzil);
    som('recarga', 0.6, 0);
  }
}

/** A lâmina passa pelo alvo um instante depois do clique, no meio do movimento. */
function usarFaca(dt: number): void {
  const p = passarFaca(faca, dt);
  faca = p.faca;
  if (p.cortou) cortarNaFrente();
  if (mao.arma !== 'faca' || !podeUsar(mao) || soltar || !game.input.down('fire') || !podeGolpear(faca) || pedido.falta > 0) return;
  faca = golpear(faca);
  som('golpe', 0.5, 0.08);
  recuo.lado.impulse(faca.lado * 0.35);
}

function cortarNaFrente(): void {
  const [o, d] = [plano(olho), plano(frente)];
  const i = alvoDaFaca(o, d, inimigos, morro.caixas);
  if (i) {
    const depois = cortar(i);
    inimigos = inimigos.map((x) => (x.id === i.id ? depois : x));
    // O sinal do golpe sai do lado do corpo voltado para o jogador.
    v.set(i.pos.x, olho.y - 0.35, i.pos.z).lerp(olho, 0.25);
    v.y = math.clamp(v.y, i.pos.y + 0.8, i.pos.y + 1.5);
    efeitos.acerto(v, frente);
    som('corte', 0.8, 0.08);
    tela.acerto(depois.estado === 'morto');
    tremor.add(0.018);
    if (depois.estado === 'morto') bonecos.get(i.id)?.cairLogo();
    pecas?.faca.bateu();
    aoFerir(i, depois);
    return;
  }
  const parede = maisPerto(o, d, morro.caixas);
  if (parede > ALCANCE_FACA * 0.8) return;
  v.copy(olho).addScaledVector(frente, parede);
  efeitos.impacto(v, normalNa(plano(v), morro.caixas));
  som('lamina', 0.5, 0.1);
  tremor.add(0.012);
  pecas?.faca.bateu();
}

function usarTroca(dt: number): void {
  pedido = ouvirTroca(pedido, game.input.pressed('trocar'), game.input.wheel !== 0, podeUsar(mao), dt);
  if (pedido.falta > 0 && podeGolpear(faca)) {
    mao = trocar(mao);
    // Largar o fuzil no meio da recarga perde a recarga.
    fuzil = { ...fuzil, recarga: 0 };
    tela.arma(mao.para);
    if (mao.para === 'faca') som('saque', 0.5, 0.04);
  }
  mao = passarMao(mao, dt);
}

// --- Quadro -------------------------------------------------------------------------------

const estaCorrendo = (): boolean => game.input.down('sprint') && corpo.velocity.length() > 4.5;

let jaTravou = false;
let emEnsaio = false;
/** O clique que devolve o mouse ao jogo não pode virar tiro. */
let soltar = false;

/** Sem o mouse preso o jogo espera. Onde o navegador nunca o prende, segue sem pausa. */
function estaPausado(): boolean {
  if (game.input.locked) jaTravou = true;
  return jogando && jaTravou && !emEnsaio && !game.input.locked;
}

/** O controle corre sempre que Shift está preso: agachado, vale o passo de agachado. */
function segurarAgachado(): void {
  if (!game.input.down('crouch')) return;
  const { x, z } = corpo.velocity;
  const passo = Math.hypot(x, z);
  if (passo > controle.speed) corpo.velocity.set((x / passo) * controle.speed, corpo.velocity.y, (z / passo) * controle.speed);
}

/** Pulo, queda e escada: a altura é do jogo, e o motor só empurra para fora das paredes. */
function moverAltura(dt: number): void {
  if (jogando && !passagem && game.input.pressed('jump')) altura = pedirPulo(altura);
  const [estava, livre] = [altura.noAr, barrar(corpo.position.x, corpo.position.z, altura.y, morro.caixas)];
  altura = passarAltura(altura, livre.x, livre.z, morro.caixas, dt);
  Object.assign(corpo.position, livre, { y: altura.y + RAIO_JOGADOR });
  corpo.velocity.y = 0;
  if (!estava && altura.vel > 0) som('passo', 0.25, 0.1);
  if (altura.impacto < 2) return;
  const forca = Math.min(1, altura.impacto / 7);
  som('pouso', 0.4 * forca, 0.08);
  recuo.baixa.impulse(-1.5 * forca);
  pecas?.arma.tranco(0.35 * forca, acaso() < 0.5 ? -1 : 1);
}

/** Move o olho: altura, recuo e zoom. */
function moverOlho(dt: number): void {
  const alto = math.damp(controle.object.position.y, altura.y + OLHO, altura.noAr ? 60 : 18, dt);
  controle.object.position.y = Number.isFinite(alto) ? alto : OLHO;
  const correndo = estaCorrendo();
  const mira = pecas?.arma.mira ?? 0;
  agachar = math.damp(agachar, game.input.down('crouch') ? 1 : 0, 10, dt);
  controle.speed = math.lerp(3.7, 1.9, Math.max(mira, agachar));
  suporte.position.set(0, (OLHO_AGACHADO - OLHO) * agachar + recuo.baixa.update(dt), 0);
  suporte.rotation.set(0, 0, 0);
  tremor.update(dt);
  suporte.rotation.x += recuo.sobe.update(dt) * 0.35;
  suporte.rotation.y += recuo.lado.update(dt) * 0.1;
  const fov = math.lerp(FOV + (correndo ? 4 : 0), FOV_MIRA, mira);
  if (Math.abs(game.camera.fov - fov) > 0.01) {
    game.camera.fov = fov + (game.camera.fov - fov) * (correndo ? 0.9 : 0.35);
    game.camera.updateProjectionMatrix();
  }
  game.camera.updateWorldMatrix(true, false);
  game.camera.getWorldPosition(olho);
  game.camera.getWorldDirection(frente);
  direita.set(1, 0, 0).transformDirection(game.camera.matrixWorld);
}

function moverArma(dt: number): void {
  if (!pecas) return;
  const correndo = estaCorrendo();
  // No ar não há passada: o balanço e o som dos passos esperam o chão.
  const ritmo = altura.noAr ? 0 : corpo.velocity.length();
  pecas.fuzil.raiz.visible = mao.arma === 'fuzil';
  // Fora da partida a faca é desenhada abaixo da tela: a placa a prepara antes da primeira troca.
  pecas.faca.passar({ dt, tempo: game.engine.elapsed, visivel: mao.arma === 'faca' || !jogando, guardada: mao.arma === 'faca' ? guardada(mao) : 1, ritmo, andado: pecas.arma.andado, correndo, giro: { y: controle.object.rotation.y, x: game.camera.rotation.x }, golpe: faca });
  pecas.arma.passar(
    { dt, tempo: game.engine.elapsed, mirando: jogando && game.input.down('mirar') && fuzil.recarga <= 0 && !correndo && mao.arma === 'fuzil' && podeUsar(mao), ritmo, correndo, giro: { y: controle.object.rotation.y, x: game.camera.rotation.x }, recarga: fuzil.recarga, guardada: mao.arma === 'fuzil' ? guardada(mao) : 1 },
    () => {
      efeitos.capsula(v.copy(olho).addScaledVector(direita, 0.7).addScaledVector(frente, 0.3).setY(olho.y - 1));
      som('capsula', 0.1, 0.15);
    },
  );
  olhoDaArma.updateMatrixWorld();

  // A arma escurece quando o jogador entra na sombra de uma casa.
  const s = luz.ceu.sun;
  const aoSol = v.copy(s.position).sub(s.target.position).normalize();
  const livre = maisPerto(plano(olho), plano(aoSol), morro.caixas) === Infinity ? 1 : 0.06;
  exposto = math.damp(exposto, livre, 7, dt);
  solDaArma.visible = s.visible;
  solDaArma.color.copy(s.color);
  solDaArma.intensity = s.intensity * exposto;
  solDaArma.position.copy(aoSol).transformDirection(game.camera.matrixWorldInverse).multiplyScalar(5);
  cenaDaArma.environmentRotation.setFromQuaternion(game.camera.getWorldQuaternion(new THREE.Quaternion()).invert());
}

function mostrarInimigos(dt: number): void {
  for (const i of inimigos) {
    const b = bonecos.get(i.id);
    if (!b) continue;
    b.mostrar(i, dt);
    const c = chamas.get(b);
    if (!c) continue;
    c.clarao.sprite.visible = c.vida > 0;
    c.vida -= dt * 20;
  }
}

const teclas = FASES.map((_, n) => `fase${n}`);
teclas.forEach((t, n) => game.input.bind(t, [`Digit${n}`, `Numpad${n}`]));

if (modesta) {
  let quadro = 0;
  game.renderer.shadowMap.autoUpdate = false;
  game.onUpdate(() => {
    if (quadro++ % QUADROS_POR_SOMBRA === 0) game.renderer.shadowMap.needsUpdate = true;
  });
}

game.onUpdate((dt) => {
  teclas.forEach((t, n) => game.input.pressed(t) && mudarFase(n));
  if (!pecas) return;
  if (estaPausado()) {
    soltar = true;
    tela.passar(dt, fuzil, jogador, pecas.arma.mira, 0, 'Clique para voltar ao jogo');
    return;
  }
  if (!game.input.down('fire')) soltar = false;
  segurarAgachado();
  if (mao.arma === 'faca') corpo.velocity.multiplyScalar(PRESSA_FACA);
  passarPassagem(dt);
  if (!jogando || passagem) corpo.velocity.set(0, 0, 0);
  mundo.step(dt);
  corpo.position.z = math.clamp(corpo.position.z, -55, 10);
  moverAltura(dt);
  moverOlho(dt);
  luzDoTiro.intensity = Math.max(0, luzDoTiro.intensity - dt * apaga);
  if (luzDoTiro.intensity === 0) look.glowFog(olho, { intensity: 0 });
  if (jogando && !passagem) {
    for (resto += dt; jogando && !passagem && resto >= PASSO - 1e-6; resto -= PASSO) passoFixo();
    if (jogando && !passagem) {
      usarTroca(dt);
      usarFuzil();
      usarFaca(dt);
    }
    if (Math.floor(pecas.arma.andado / 1.55) !== passoAnterior) {
      passoAnterior = Math.floor(pecas.arma.andado / 1.55);
      som('passo', corpo.velocity.length() > 4.5 ? 0.3 : 0.16, 0.12);
    }
  }
  moverArma(dt);
  mostrarInimigos(dt);
  efeitos.passar(dt, chao);
  const aviso = fuzil.recarga > 0 ? 'Recarregando' : '';
  tela.passar(dt, fuzil, jogador, pecas.arma.mira, Math.min(1, corpo.velocity.length() / 6 + pecas.arma.clarao * 0.5), aviso);
});

// --- Carga --------------------------------------------------------------------------------

async function carregar(): Promise<void> {
  const [corpoIni, corpoChefe, armaIni, meu, lamina] = await Promise.all([models.loadModel('./modelos/inimigo.glb'), models.loadModel('./modelos/alemao.glb'), models.loadModel('./modelos/arma.glb'), models.loadModel('./modelos/fuzil.glb'), models.loadModel('./modelos/faca.glb')]);
  const naMao = criarFuzil(meu);
  const facaViva = criarFacaViva(lamina);
  olhoDaArma.add(naMao.raiz, facaViva.raiz, facaViva.rastro);
  claraoNaArma.position.set(0.1, -0.1, -0.8);
  const montar = (modelo: typeof corpoIni, porte = 1): Boneco => {
    const b = criarBoneco(modelo, armaIni, porte);
    const clarao = criarClarao();
    b.boca.add(clarao.sprite);
    chamas.set(b, { clarao, vida: 0 });
    game.add(b.raiz);
    return b;
  };
  // O modelo do chefão chega com brilho de verniz: vira couro e tecido.
  corpoChefe.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial)) return;
    o.material.roughness = 1.6;
    o.material.metalness = 0.25;
  });
  const chefe = montar(corpoChefe, PORTE_CHEFE);
  chefe.raiz.visible = false;
  pecas = {
    fuzil: naMao,
    chefe,
    arma: criarArma(naMao, olhoDaArma, claraoNaArma),
    faca: facaViva,
    novoBoneco: () => montar(corpoIni),
  };
  // Os corpos de todos os setores nascem agora, para nenhum quadro do tiroteio pagar por eles.
  for (let i = 0; i < Math.max(...TURNOS.map(alvosDe)); i++) {
    const b = pecas.novoBoneco();
    b.raiz.visible = false;
    reserva.push(b);
  }
  mudarFase(leve ? FASE_LEVE : Number(busca.get('fase') ?? FASE_FINAL));
  mudarTurno(math.clamp(Number(busca.get('turno') ?? 1) - 1, 0, TURNOS.length - 1));
  reiniciar();
  await game.renderer.compileAsync(game.scene, game.camera);
  if (leve) game.engine.step(0);
  if (game.input.touch) return tela.erro('Este jogo precisa de teclado e mouse. Abra em um computador.', 'Só no computador');
  // Sem placa, os sons esperam o clique, para a abertura aparecer antes.
  tela.pronta(leve ? comecarLeve : comecar);
  if (!leve) await carregarSons();
}

function comecarLeve(): void {
  comecar();
  carregarSons()
    .then(() => jogando && vento.soprar())
    .catch((e: unknown) => console.warn('som', e));
}

/** Os sons chegam depois do resto: sem eles o jogo funciona, só mais quieto. */
let sonsPedidos = false;
async function carregarSons(): Promise<void> {
  if (sonsPedidos) return;
  sonsPedidos = true;
  const nomes = ['tiro', 'tiro_longe', 'recarga', 'vazio', 'impacto', 'acerto', 'queda', 'passo', 'zunido', 'dano', 'ambiente', 'explosao', 'capsula', 'grito', 'golpe', 'corte', 'lamina', 'saque', 'pouso'];
  await game.audio.load(Object.fromEntries(nomes.map((n) => [n, `./som/${n}.mp3`])));
}

const pronto = carregar().catch((e: unknown) => {
  console.error(e);
  tela.erro('Algum arquivo do jogo não chegou. Recarregue a página.');
});

/** Para fotografar e testar: mesma semente e mesmos passos dão sempre a mesma imagem. */
const ensaio = {
  pronto,
  game,
  look,
  luz,
  corpo,
  controle,
  mudarFase,
  mudarTurno,
  comecar,
  estado: () => ({ jogando, vida: jogador.vida, pente: fuzil.pente, abatidos, turno, passando: passagem !== null, venceuTudo, setor: missao.setor, inimigos, z: corpo.position.z, fase: faseAtual, mira: pecas?.arma.mira ?? 0, botijoes, arma: mao.arma, trocando: !podeUsar(mao), altura: altura.y, noAr: altura.noAr, golpe: faca.golpe }),
  parar(z: number, semente: number): void {
    game.engine.stop();
    emEnsaio = true;
    Math.random = sorteio(semente);
    reiniciar(z, semente);
    jogando = true;
    tela.jogando();
  },
  por(x: number, z: number, chefe = false): void {
    nascer({ x, y: chao(z), z }, { x, y: chao(z), z }, chefe);
  },
  explodir,
  missaoEm(setor: number): void {
    missao = { ...novaMissao(), setor };
  },
};
Object.assign(window, { __ENSAIO__: ensaio });
game.probe.register('alvorada', () => ({ ...ensaio.estado(), inimigos: inimigos.length }));
