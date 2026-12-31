import * as THREE from 'three';
import { createGame } from 'easy-game-maker/3d';
import { O } from './anim/comum.ts';
import { Movimentos } from './anim/movimentos.ts';
import { aliviar, desenhaPorCpu, nomeDaPlaca, placaModesta } from './cena/placa.ts';
import { BolaVista, Marca } from './cena/bola.ts';
import { Camera, MODOS, NOME_CAMERA, type Modo } from './cena/camera.ts';
import { Estadio } from './cena/estadio.ts';
import { CLIMA, Chuva, Horizonte, mudarTempo } from './cena/clima.ts';
import { Gol } from './cena/gol.ts';
import { MiraVista } from './cena/mira.ts';
import { Cartao } from './cena/cartao.ts';
import { LENTO, Replay } from './cena/replay.ts';
import { criarGramado } from './cena/gramado.ts';
import type { Campeonato } from './campeonato/tipos.ts';
import type { Proximo } from './campeonato/campeonato.ts';
import type { Kit } from './cena/uniforme.ts';
import { daPartida, type Aparencia } from './dados/corpos.ts';
import { Elenco } from './elenco.ts';
import { BOTOES, Comandos, type Aperto, type Botao } from './entrada.ts';
import { DT, giroCurto } from './jogo/campo.ts';
import { clube, clubeDeFabrica, CLUBES, distanciaDeCor, escalar, type Clube } from './jogo/clubes.ts';
import { quemFesteja } from './jogo/festa.ts';
import { convertidos } from './jogo/disputa.ts';
import { direta, NOME_EFEITO } from './jogo/mira.ts';
import { criarPartida, minuto, passo, segundoTempo, SEM_ENTRADA } from './jogo/partida.ts';
import { climaDe, CLIMAS, ESTADIOS, estadioDe, SEDE_DA_FINAL, type Sede } from './jogo/sede.ts';
import type { Evento, Parada, Partida } from './jogo/tipos.ts';
import { criarSom } from './som/som.ts';
import { Locutor } from './som/locutor.ts';
import DURACOES from './som/duracoes.json';
import { Placar } from './telas/placar.ts';
import { TelaCampeonato } from './telas/campeonato.ts';
import { Telas, type Escolha } from './telas/telas.ts';

const busca = new URLSearchParams(location.search), robo = busca.has('robo');
const desenhista = new THREE.WebGLRenderer({ antialias: !busca.has('leve'), powerPreference: 'high-performance' });
const placa = nomeDaPlaca(desenhista), leve = desenhaPorCpu(placa) || busca.has('leve'), modesta = placaModesta(placa) || busca.has('modesta');
const teclas: Record<Botao | 'corre' | 'camera', string[]> = { a: ['KeyJ', 'Pad0'], b: ['KeyK', 'Pad1'], x: ['KeyL', 'Pad2'], y: ['KeyI', 'Pad3'], drible: ['KeyU', 'Pad5'], tesoura: ['KeyO', 'Pad4'], simula: ['KeyP', 'Pad6'], corre: ['ShiftLeft', 'ShiftRight', 'Pad7'], camera: ['KeyC', 'Pad8'] };
const game = createGame({ rendererFactory: () => desenhista, fov: 25, near: 0.1, far: 420, exposure: 1.02, background: '#a9cdea', actions: teclas, ...(leve ? { shadows: false, maxPixelRatio: 0.4 } : { quality: 'auto' as const, maxPixelRatio: modesta ? 1 : 1.5 }) });
game.engine.stop();

const carrega = new THREE.TextureLoader(), chegadas: Promise<void>[] = [], abrirTex = (n: string, repete: boolean): THREE.Texture => { let t!: THREE.Texture; chegadas.push(new Promise((ok, erro) => { t = carrega.load(`./tex/${n}.webp`, () => ok(), undefined, () => erro(new Error(`textura ${n}`))); })); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (repete) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const folha = abrirTex('torcida', false), grama = abrirTex('grama', true);
const estadio = new Estadio(leve, !leve, folha), gols = { 1: new Gol(1, !leve), [-1]: new Gol(-1, !leve) } as Record<1 | -1, Gol>, bola = new BolaVista(!leve), marca = new Marca(), mira = new MiraVista(), chuva = new Chuva(leve ? 500 : 2600), horizonte = new Horizonte();
game.add(estadio.grupo, criarGramado(estadio.painel.brilho, grama), gols[1].grupo, gols[-1].grupo, bola.malha, marca.grupo, mira.grupo, chuva.grupo, horizonte.malha);
chegadas.push(Promise.allSettled([document.fonts.load('72px Anton', 'Ação'), document.fonts.load('900 72px "Barlow Condensed"', '0')]).then(() => estadio.painel.escrever()));
const guardada = ((): Modo => { try { const m = localStorage.getItem('ssf-camera') as Modo | null; return m && MODOS.includes(m) ? m : 'tv'; } catch { return 'tv'; } })();
const camera = new Camera(game.camera, MODOS.find((m) => m === busca.get('camera')) ?? guardada), comandos = new Comandos(), placar = new Placar(), som = criarSom(game), locutor = new Locutor(DURACOES), replay = new Replay(), cartao = new Cartao();
game.add(cartao.malha);
let narrando = ((): boolean => { try { return localStorage.getItem('ssf-narracao') !== 'nao'; } catch { return true; } })(), clima: Sede['clima'] = 'dia';
/** Segundos de comemoração antes do replay. */
const REPLAY = 4.7, FIM_DA_FESTA = 9;

let elenco: Elenco | null = null, m: Partida, escolha: Escolha = { meu: 0, dele: 1, nivel: 0, minutos: 3, camera: camera.modo, estadio: ESTADIOS.find((n) => n === busca.get('estadio')) ?? 'mandante', clima: CLIMAS.find((n) => n === busca.get('clima')) ?? 'dia' };
/** A partida em andamento vale por um campeonato. */
let torneio: { c: Campeonato; p: Proximo; gravado: boolean } | null = null;
/** De onde a falta direta ou o pênalti está sendo batido. A câmera fica nele até o lance se resolver. */
let cobranca: { x: number; z: number; gol: number; penalti: boolean; desde: number; lado: number } | null = null;
let noCartao = false, ladoDoReplay = 1;
let resto = 0, jogando = false, vistos = 0, animo = 0, resumoEm = 0, demora = 0;
const antes = Array.from({ length: 23 }, () => ({ x: 0, z: 0, rumo: 0 })), bolaAntes = new THREE.Vector3(), alvo = new THREE.Vector3(), olhos = new THREE.Vector3(), v = new THREE.Vector3();
const clubes = (): [Clube, Clube] => torneio ? [clube(torneio.c.meu), clube(torneio.p.adversario)] : [CLUBES[escolha.meu]!, CLUBES[escolha.dele]!];

/** Onde se joga: na partida rápida, o que foi escolhido; no campeonato, a casa do mandante. */
function sede(): Sede {
  if (!torneio) return { estadio: escolha.estadio === 'mandante' ? estadioDe(clubes()[0]) : escolha.estadio, clima: escolha.clima };
  const { c, p } = torneio; return p.rodada.nome === 'Final' ? SEDE_DA_FINAL : { estadio: estadioDe(clube(p.jogo.casa)), clima: climaDe(c.semente, c.atual) };
}
let quem: Aparencia[] = [];
/** Os corpos que entram nesta partida. Buscar um novo leva um instante. */
async function chamarTimes(): Promise<boolean> { const [a, b] = clubes(); return elenco!.trazer(daPartida(a, b).map((x) => x.corpo)); }
let espera = 0, entrando = false;
/** No menu, espera a pessoa parar de trocar de time antes de buscar os corpos. */
function chamarDepois(): void { clearTimeout(espera); espera = window.setTimeout(() => { if (jogando) return; chamarTimes().then((ok) => { if (ok && !jogando) novaPartida(); }).catch((e: unknown) => console.warn('Os jogadores deste time não carregaram', e)); }, 700); }
/** Só começa com os jogadores certos em campo. */
function entrarEmCampo(): void {
  entrando = true; clearTimeout(espera); game.engine.stop(); placar.dizer('Os times entram em campo', 9);
  chamarTimes().then((ok) => { if (!ok || !jogando) return; entrando = false; placar.calar(); novaPartida(); game.engine.start(); }).catch((e: unknown) => { jogando = false; torneio = null; telas.falha(`Não foi possível carregar os jogadores. Confira a conexão e tente de novo. (${String(e)})`); game.engine.start(); });
}
/** Duas camisas parecidas confundem: o visitante troca para o uniforme claro ou escuro. */
function kitsDaPartida(): { kits: Kit[]; visitante: Clube } {
  const [a, b] = clubes(), claro = new THREE.Color(a.camisa).getHSL({ h: 0, s: 0, l: 0 }).l > 0.5;
  const visitante: Clube = distanciaDeCor(a.camisa, b.camisa) > 120 ? b : { ...b, camisa: claro ? '#20242c' : '#f3f3ee', detalhe: claro ? '#f3f3ee' : b.camisa, calcao: claro ? '#20242c' : '#f3f3ee', meiao: claro ? '#20242c' : '#f3f3ee' };
  quem = daPartida(a, b); const kits = m.atletas.map((p, i): Kit => { const c = p.time ? visitante : a, { tom, cabelo } = quem[i]!; return p.goleiro ? { camisa: c.goleiro, detalhe: '#17191d', calcao: c.goleiro, meiao: c.goleiro, num: p.num, tom, cabelo } : { camisa: c.camisa, detalhe: c.detalhe, calcao: c.calcao, meiao: c.meiao, num: p.num, tom, cabelo }; });
  return { kits: [...kits, { camisa: '#b9a3ea', detalhe: '#15171a', calcao: '#15171a', meiao: '#15171a', num: 0 }], visitante };
}
function novaPartida(): void {
  const [a, b] = clubes(), t = torneio, minutos = t?.c.minutos ?? escolha.minutos, semente = Number(busca.get('semente')) || Math.floor(Math.random() * 1e9);
  m = criarPartida({ semente, duracao: Number(busca.get('segundos')) || minutos * 60, humano: robo || !jogando ? null : 0, dificuldade: t?.c.nivel ?? escolha.nivel, ...(t?.p.decide ? { decide: t.p.ida ?? [0, 0] } : {}), times: [escalar(a), escalar(b)], formas: [a.forma, b.forma] });
  const { kits, visitante } = kitsDaPartida(); elenco?.uniformizar(kits); placar.clubes(a, visitante); { const s = sede(), c = CLIMA[s.clima]; clima = s.clima; estadio.erguer(s.estadio); mudarTempo(c, game.scene, game.renderer, chuva); horizonte.mostrar(estadio.horizonte, c); estadio.torcer(a, visitante); estadio.iluminar(c); cores = [a, visitante]; } if (leve) aliviar(game.scene);
  cobranca = null; vistos = 0; resto = 0; resumoEm = 0; comandos.zerar(); fecharReplay(); som.calarVoz(); if (jogando) { const ids = [a, b].map((c) => (clubeDeFabrica(c) ? c.id : '')) as [string, string]; void som.trazerTimes(ids); locutor.comecar(clima, ids); } cortar();
}
function fecharReplay(): void { replay.zerar(); document.body.classList.remove('repetindo'); document.getElementById('replay')!.hidden = true; }
function abrirReplay(): void { replay.comecar(); document.body.classList.add('repetindo'); document.getElementById('replay')!.hidden = false; placar.calar(); locutor.replay(); elenco?.cortar(); camera.cortar(); bola.cortar(); }
function guardarAntes(): void { m.atletas.forEach((p, i) => { const q = antes[i]!; q.x = p.x; q.z = p.z; q.rumo = p.rumo; }); Object.assign(antes[22]!, { x: m.arbitro.x, z: m.arbitro.z, rumo: m.arbitro.rumo }); bolaAntes.set(m.bola.x, m.bola.y, m.bola.z); }
function cortar(): void { guardarAntes(); elenco?.cortar(); camera.cortar(); bola.cortar(); }

const FALAS: Partial<Record<Evento['nome'], string>> = { impedimento: 'Impedimento', falta: 'Falta', penalti: 'Pênalti!', amarelo: 'Cartão amarelo', vermelho: 'Cartão vermelho', simulacao: 'Simulação!', vantagem: 'Vantagem', escanteio: 'Escanteio', lateral: 'Lateral', tiroMeta: 'Tiro de meta', trave: 'Na trave!' };
function reagir(e: Evento): void {
  locutor.ouvir(e, m); const lado = (m.bola.x - game.camera.position.x) / 45;
  const fala = FALAS[e.nome]; if (fala) placar.dizer(fala, 1.5);
  switch (e.nome) {
    case 'chute': if (cobranca) comandos.zerar(); som.tocar('chute', e.forca, lado); animo = Math.max(animo, 0.6); if (e.forca > 0.75) camera.tremer(0.25); break;
    case 'passe': som.tocar('toque', 0.4 + e.forca, lado); break;
    case 'toque': case 'desarme': som.tocar('toque', e.forca * 0.7, lado); break;
    case 'trave': som.tocar('trave'); som.tocar('uuh'); estadio.festa(0.5); break;
    case 'defesa': som.tocar('luva'); som.tocar('uuh'); placar.dizer('Defendeu!', 1.1); estadio.festa(0.4); break;
    case 'rede': som.tocar('rede'); break;
    case 'gol': { const p = m.atletas[m.autor], contra = p && p.time !== e.time; som.tocar('gol'); placar.dizer('Gol!', 3.4, 'festa'); animo = 1; estadio.festa(1); if (contra) placar.dizer('Gol contra', 3, 'festa'); break; }
    case 'falta': case 'penalti': som.tocar('apito'); som.tocar('corpo'); break;
    case 'amarelo': case 'vermelho': cartao.cor(e.nome); if (e.time === 0) som.tocar('vaia'); break;
    case 'impedimento': case 'simulacao': som.tocar('apito'); break;
    case 'fora': som.tocar('uuh'); break;
    case 'intervalo': case 'fim': som.tocar('apitoFim'); placar.dizer(e.nome === 'fim' ? 'Fim de jogo' : 'Intervalo', 2.4); resumoEm = 2.6; break;
    case 'corte': fecharReplay(); enquadrar(); cortar(); if (m.parada?.tipo === 'saida') som.tocar('apito'); break;
    default: break;
  }
}
/** Falta minha e todo pênalti: a câmera desce para trás da bola. */
function enquadrar(): void { const q = m.parada; cobranca = !robo && q && direta(m, q) && (q.time === 0 || q.tipo === 'penalti') ? { x: q.x, z: q.z, gol: m.sentido[q.time], penalti: q.tipo === 'penalti', desde: -1, lado: 0 } : null; }
/** Volta à câmera escolhida quando a bola é defendida, sai ou se perde. */
function seguirCobranca(dt: number): void {
  const c = cobranca; if (!c) return; if (m.fase === 'cobranca') { const a = m.parada?.mira; c.lado += ((a && !c.penalti ? a.z * 0.22 : 0) - c.lado) * Math.min(1, dt * 4); return; }
  c.desde = Math.max(0, c.desde) + dt; if (m.fase === 'gol' ? m.faseT > 1.5 : m.disputa ? false : c.desde > (m.tiro ? 2 : 1)) { cobranca = null; camera.cortar(); }
}
/** O lance é do meu time: decide o que os botões fazem. */
const atacando = (): boolean => { const com = m.dono ?? m.naMao; if (m.fase === 'cobranca') return m.parada?.time === 0; if (com) return com.time === 0; return m.receptor >= 0 ? m.atletas[m.receptor]!.time === 0 : m.ultimo?.time !== 1; };
function aperto(): Aperto { const i = game.input; return { x: i.move.x, y: -i.move.y, corre: i.down('corre'), botoes: Object.fromEntries(BOTOES.map((b) => [b, i.down(b) || i.pressed(b)])) as Record<Botao, boolean> }; }

function umPasso(a: Aperto): void {
  const tempo = m.tempo; guardarAntes(); passo(m, jogando && !robo ? comandos.entregar(a, camera.olhar) : SEM_ENTRADA);
  // No intervalo e no fim o relógio para: sem isto, o último evento se repetiria a cada passo.
  if (m.tempo === tempo) return;
  const novos = m.eventos.filter((e) => e.t === m.tempo); for (const e of novos) if (jogando) reagir(e); else if (e.nome === 'corte') { cobranca = null; cortar(); }
  const b = m.bola, rede = novos.some((e) => e.nome === 'rede') ? { x: b.x, y: b.y, z: b.z, vx: (b.x - bolaAntes.x) * 60, vy: (b.y - bolaAntes.y) * 60, vz: (b.z - bolaAntes.z) * 60 } : null; if (rede) naRede(rede);
  if (jogando && !m.disputa) replay.gravar(m, novos.some((e) => e.nome === 'gol'), rede);
  vistos++;
}
const naRede = (r: { x: number; y: number; z: number; vx: number; vy: number; vz: number }): void => gols[r.x > 0 ? 1 : -1].bater(r.x, r.y, r.z, r.vx, r.vy, r.vz);
/** O gol outra vez, com a partida parada. */
function repetir(dt: number): void {
  const segue = replay.passar(dt), e = elenco!, gol = m.bola.x > 0 ? 1 : -1; if (!segue || BOTOES.some((b) => game.input.pressed(b))) { fecharReplay(); replay.parar(); m.faseT = FIM_DA_FESTA; cortar(); return; }
  replay.bola(alvo); const dono = replay.dono, mao = replay.naMao, posse = m.parada?.time ? 0 : 1, r = replay.naRede(); if (r) { naRede(r); som.tocar('rede', 0.6); }
  let presa = false; for (let i = 0; i < 23; i++) { const c = replay.corpo(i), p = m.atletas[i]; e.passar(i, { ...c, marcando: !!p && p.time !== posse, goleiro: !!p?.goleiro, segura: mao === i, bola: alvo }, dt * LENTO, game.camera, i === dono || !!c.gesto || Math.hypot(c.x - alvo.x, c.z - alvo.z) < 7, !p?.expulso); if (mao === i) { alvo.copy(e.vivos[i]!.anim.presa); presa = true; } } e.virar();
  bola.passar(dt, alvo, presa, false); marca.passar(0, 0, 0, false, false); mira.passar(m, null, 0, m.tempo); cartao.malha.visible = false;
  camera.passar(dt, { bola: bola.lugar, vx: 0, vz: 0, jogador: { x: 0, z: 0, rumo: 0 }, ataque: 1, olhos: null, cobranca: null, retrato: innerHeight > innerWidth, festa: null, replay: { gol, lado: ladoDoReplay } });
  estadio.dentro(true); estadio.focar(bola.lugar.x, bola.lugar.z, 26);
}
function mostrar(dt: number): void {
  const f = resto / DT, b = m.bola; alvo.set(b.x, b.y, b.z); if (alvo.distanceTo(bolaAntes) < 1.2) alvo.lerp(bolaAntes, 1 - f);
  const eu = m.atletas[m.humano.sel]!, posse = (m.dono ?? m.naMao ?? m.ultimo)?.time ?? 0, e = elenco!, mostra = jogando && m.arbitro.gesto?.nome === 'cartao', festeja = mostra ? m.arbitro : m.fase === 'gol' && m.faseT > 1.5 ? quemFesteja(m) : null; if (mostra !== noCartao) { noCartao = mostra; camera.cortar(); }
  const lugar = (i: number, p: { x: number; z: number; rumo: number }): { x: number; z: number; rumo: number } => { const q = antes[i]!; return { x: q.x + (p.x - q.x) * f, z: q.z + (p.z - q.z) * f, rumo: q.rumo + giroCurto(q.rumo, p.rumo) * f }; };
  let presa = false; const mao = m.naMao;
  m.atletas.forEach((p, i) => { const segura = mao === p && !(p.gesto && p.gesto.nome !== 'lateral' && p.gesto.nome !== 'arremessa' && p.gesto.t > p.gesto.chave - 0.25 && !p.gesto.nome.match(/^(merg|def|aga|enc)/)); const s = lugar(i, p);
    e.passar(i, { ...s, vx: p.vx, vz: p.vz, gesto: p.gesto, marcando: posse !== p.time, goleiro: p.goleiro, segura, toque: m.dono === p ? { falta: p.toque, desde: p.desdeToque } : null, bola: alvo }, dt, game.camera, !leve && (p === eu || p === m.dono || !!p.gesto || Math.hypot(p.x - b.x, p.z - b.z) < 6), !p.expulso);
    if (segura && !p.expulso) { alvo.copy(e.vivos[i]!.anim.presa); presa = true; } });
  const j = m.arbitro; e.passar(22, { ...lugar(22, j), vx: j.vx, vz: j.vz, gesto: j.gesto, marcando: false, goleiro: false, segura: false, toque: null, bola: alvo }, dt, game.camera, !!j.gesto, true); e.virar(); { const o = e.vivos[22]!.anim.esq.ossos; cartao.passar(j.gesto, [o[O['maoD']!]!, o[O['maoE']!]!], j.rumo); }
  bola.passar(dt, alvo, presa, camera.modo === 'tv' && !cobranca); const l = lugar(eu.id, eu), dentro = !!cobranca || camera.modo === 'atras' || camera.modo === 'olhos'; mira.passar(m, m.fase === 'cobranca' && jogando && !robo && m.parada?.time === 0 ? m.parada : null, comandos.carga ? Math.max(0.15, comandos.forca) : m.parada?.bate != null ? m.atletas[m.parada.cobrador]?.pedido?.forca ?? 0.5 : 0.5, m.tempo);
  marca.passar(l.x, l.z, m.tempo, jogando && !robo && !festeja && !cobranca && camera.modo !== 'olhos', !dentro);
  if (camera.modo === 'olhos') e.vivos[eu.id]!.anim.esq.ossos[O['cabeca']!]!.getWorldPosition(olhos);
  const com = robo || !jogando ? { x: bola.lugar.x, z: bola.lugar.z, rumo: 0 } : l; camera.passar(dt, { bola: bola.lugar, vx: b.vx, vz: b.vz, jogador: com, ataque: m.sentido[robo ? posse : 0], olhos: jogando ? olhos : null, cobranca, retrato: innerHeight > innerWidth, festa: festeja, replay: null });
  estadio.dentro(dentro || !!festeja); estadio.focar(dentro ? l.x : bola.lugar.x, dentro ? l.z : bola.lugar.z * 0.7, dentro ? 26 : 40);
  if (jogando && !robo && comandos.carga && m.parada?.bate == null && !dentro) { v.set(l.x, 0, l.z).project(game.camera); placar.forca(comandos.forca, (v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight + 16); } else if (cobranca && comandos.carga && m.parada?.bate == null) { v.copy(bola.lugar).project(game.camera); placar.forca(comandos.forca, (v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight + 34); } else placar.forca(jogando && comandos.carga && m.parada?.bate == null ? comandos.forca : null, innerWidth / 2, innerHeight * 0.72);
}
const DICAS: Partial<Record<string, string>> = { saida: 'Aponte e passe', lateral: 'Aponte e passe', escanteio: 'Aponte e cruze com o lançamento', falta: 'Aponte e passe, lance ou chute', tiroMeta: 'Aponte e passe ou lance' };

const tecla = (nome: string, teclado: string): string => game.input.touch ? nome : teclado;
function dica(q: Parada): string {
  if (q.time !== 0) return q.tipo === 'penalti' ? 'Segure o lado para onde quer saltar' : ''; if (!q.mira) return DICAS[q.tipo] ?? '';
  if (q.bate !== null) return `Toque ${tecla('Chute', 'K')} de novo quando o anel fechar`;
  return q.tipo === 'penalti' ? `Mire no gol e segure ${tecla('Chute', 'K')}` : `${NOME_EFEITO[q.mira.efeito]}. ${tecla('Efeito', 'U')} troca, ${tecla('Chute', 'K')} bate`;
}
game.onUpdate((real) => {
  if (!elenco || !m) return; const dt = Math.min(real, 0.1), t0 = performance.now();
  if (jogando && game.input.pressed('camera')) mudarCamera(); const a = aperto(), ataque = atacando(); if (jogando && !robo) comandos.ler(a, ataque, dt);
  if (jogando && replay.pronto && m.fase === 'gol' && m.faseT > REPLAY) { ladoDoReplay = m.bola.z > 0 ? -1 : 1; abrirReplay(); }
  const repete = replay.rodando; if (!repete) { resto = Math.min(resto + dt, 0.12); while (resto >= DT) { umPasso(a); resto -= DT; } } seguirCobranca(dt); placar.cobrar(!!cobranca, m.parada?.tipo === 'falta' && !!m.parada.mira); if (repete) repetir(dt); else mostrar(dt);
  estadio.passar(dt); chuva.passar(dt, game.camera.position, bola.lugar); estadio.telao?.mostrar({ sigla: cores[0].sigla, cor: cores[0].camisa }, { sigla: cores[1].sigla, cor: cores[1].camisa }, m.placar, `${Math.floor(minuto(m))}'`); gols[1].passar(dt, bola.lugar); gols[-1].passar(dt, bola.lugar); animo += ((Math.abs(m.bola.x) > 32 ? 0.5 : 0.15) - animo) * Math.min(1, dt * 0.7);
  if (jogando) { som.ambiente(animo, clima === 'chuva'); const f = locutor.passar(dt, m); if (f && narrando) som.falar(f.id, f.corta); const eu = m.atletas[m.humano.sel]!; placar.passar(dt, m, eu, ataque, minuto(m), m.fase === 'cobranca' && m.parada && m.faseT > 0.6 && !robo ? dica(m.parada) : ''); if (resumoEm > 0 && (resumoEm -= dt) <= 0) { game.engine.stop(); gravar(); telas.resumir(m, ...clubes(), !!torneio); } }
  else if (m.fase === 'intervalo') segundoTempo(m); else if (m.fase === 'fim') novaPartida();
  demora += (performance.now() - t0 - demora) * 0.05;
});
/** O resultado é salvo assim que a partida acaba, antes de qualquer botão. */
function gravar(): void { if (!torneio || torneio.gravado || m.fase !== 'fim') return; torneio.gravado = true; const [a, b] = m.placar, f = m.disputa?.feitos; campeonato.registrar(torneio.c, { gols: [a, b], ...(f ? { pen: [convertidos(f[0]), convertidos(f[1])] as const } : {}) }); }
/** Volta para a tela do campeonato, com uma partida qualquer ao fundo. */
function voltarAoCampeonato(): void { const liga = torneio!.c.liga; torneio = null; jogando = false; camera.modo = 'tv'; telas.abrir('campeonato'); campeonato.mostrar(liga); novaPartida(); game.audio.mute(calado); game.engine.start(); }
function mudarCamera(): void { const n = camera.trocar(); placar.dizer(NOME_CAMERA[n], 1); try { localStorage.setItem('ssf-camera', n); } catch { /* sem armazenamento, a escolha vale só nesta partida */ } }

let lugarDeAntes = escolha, cores: [Clube, Clube] = clubes();
const telas = new Telas(escolha, {
  entrar: () => { if (elenco) game.engine.start(); },
  mudou: (e) => { const troca = e.meu !== escolha.meu || e.dele !== escolha.dele; escolha = e; if (camera.modo !== e.camera) camera.modo = 'tv'; const outra = e.estadio !== lugarDeAntes.estadio || e.clima !== lugarDeAntes.clima; lugarDeAntes = e; if ((troca || outra) && elenco) novaPartida(); if (troca && elenco) chamarDepois(); },
  comecar: (e) => { torneio = null; escolha = e; camera.modo = e.camera; try { localStorage.setItem('ssf-camera', e.camera); } catch { /* idem */ } jogando = true; entrarEmCampo(); },
  pausar: (sim) => { game.audio.mute(sim || calado); if (sim) game.engine.stop(); else game.engine.start(); }, refazer: () => { game.audio.mute(calado); novaPartida(); game.engine.start(); },
  sair: () => { if (torneio) { voltarAoCampeonato(); return; } jogando = false; camera.modo = 'tv'; novaPartida(); game.audio.mute(calado); game.engine.start(); }, seguir: () => { if (m.fase === 'fim' && torneio) { voltarAoCampeonato(); return; } if (m.fase === 'fim') novaPartida(); else { segundoTempo(m); locutor.recomecar(); cortar(); } game.engine.start(); }, narrar: (sim) => { narrando = sim; if (!sim) som.calarVoz(); try { localStorage.setItem('ssf-narracao', sim ? 'sim' : 'nao'); } catch { /* sem armazenamento, vale só agora */ } }, mudo: (sim) => { calado = sim; }, campeonato: (l) => campeonato.mostrar(l),
});
const campeonato = new TelaCampeonato({
  jogar: (c, p) => { torneio = { c, p, gravado: false }; camera.modo = telas.escolha.camera; jogando = true; telas.abrir('jogo'); entrarEmCampo(); },
  voltar: () => telas.abrir('inicio'), ajustes: () => ({ nivel: telas.escolha.nivel, minutos: telas.escolha.minutos }),
});
let calado = false; telas.narra(narrando); if (leve || matchMedia('(prefers-reduced-motion: reduce)').matches) telas.semFilme();
camera.modo = 'tv';
addEventListener('keydown', (e) => { if (e.code === 'Escape' && !e.repeat) telas.escapar(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) telas.pausar(); });
desenhista.domElement.addEventListener('webglcontextlost', () => { game.engine.stop(); telas.falha('A placa de vídeo do aparelho parou. Recarregue a página para continuar.'); });
document.getElementById('camera')!.onclick = mudarCamera;
if (game.input.touch) { document.body.classList.add('toque'); document.getElementById('toques')!.hidden = false; for (const b of document.querySelectorAll<HTMLElement>('#toques button')) { const k = b.dataset.tecla!, solta = (): void => { b.classList.remove('on'); game.input.release(k); }; b.onpointerdown = (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); game.input.press(k); }; b.onpointerup = b.onpointercancel = solta; } }
// O botão Start do controle também pausa; o motor do jogo para na pausa, então a leitura é direta.
let start = false; setInterval(() => { const p = navigator.getGamepads?.().find((g) => g?.connected), aperta = !!p?.buttons[9]?.pressed; if (aperta && !start) telas.escapar(); start = aperta; }, 80);
game.probe.register('partida', () => ({ tela: telas.atual, placar: m?.placar, fase: m?.fase, minuto: m ? minuto(m) : 0, sel: m?.humano.sel, dono: m?.dono?.id ?? -1, bola: m ? [m.bola.x, m.bola.y, m.bola.z] : null, camera: camera.modo, leve, modesta, placa, demora, passos: vistos }));

novaPartida();
Promise.all([Movimentos.abrir('./mov/movimentos.bin'), ...chegadas]).then(async ([mov]) => { const e = new Elenco(game, mov, leve, leve || modesta); elenco = null; const [a, b] = clubes(); await e.trazer(daPartida(a, b).map((x) => x.corpo)); return e; }).then((e) => {
  elenco = e; novaPartida(); telas.pronto();
  // Durante o vídeo o jogo fica parado: um quadro só, para a placa já ter tudo pronto quando a tela abrir.
  if (telas.atual === 'abertura') game.engine.step(1 / 60); else game.engine.start();
  if (busca.has('direto') || robo) { jogando = true; telas.abrir('jogo'); camera.modo = MODOS.find((k) => k === busca.get('camera')) ?? 'tv'; novaPartida(); game.engine.start(); }
  Object.assign(window, { pronto: true }); void som.carregar().then(() => Object.assign(window, { sons: true }));
}).catch((e: unknown) => telas.falha(`Não foi possível carregar o jogo: ${String(e)}`));
Object.assign(window, { jogo: { get m(): Partida { return m; }, get elenco(): Elenco | null { return elenco; }, camera, game, bola, estadio, replay, locutor, get entrando(): boolean { return entrando; } } });
