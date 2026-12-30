/** O painel da corrida: só escreve na página o que mudou. */
import { COMPOSTOS, type Composto } from './regras/pneus.ts';
import type { Corrida, Corredor, Resultado } from './regras/corrida.ts';
import { TANQUE, type Pedido } from './regras/box.ts';
import { donoDoCarro, type Equipe, type EquipeId } from './regras/equipes.ts';

export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
export const relogio = (t: number | null): string => { if (t === null) return '–'; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 9.9995 ? '0' : ''}${s.toFixed(3)}`; };
const corDoGasto = (g: number): string => `hsl(${120 - 120 * Math.min(1, g * 1.15)} 60% 48%)`;

const ETAPAS = { sobe: 'Carro no macaco', solta: 'Soltando as rodas', tira: 'Tirando os pneus', poe: 'Pneus novos', aperta: 'Apertando as rodas', desce: 'Carro no chão' } as const;
/** O mapa nasce aqui, e não no HTML: o `egm build` estica o primeiro canvas que encontra antes de o jogo 3D se apresentar. */
function criarMapa(): HTMLCanvasElement { const m = document.createElement('canvas'); m.id = 'mapa'; m.width = m.height = 300; m.setAttribute('aria-hidden', 'true'); $('painel').before(m); return m; }
export class Tela {
  private readonly papel = criarMapa();
  private readonly escrito = new Map<string, string>(); private noBox = false; private aviso = 0; private fala = 0; private quadro = 0; private readonly linhas: HTMLLIElement[] = []; private fundo: ImageData | null = null; private escala: (x: number, z: number) => [number, number] = () => [0, 0];
  private texto(id: string, v: string): void { if (this.escrito.get(id) !== v) { this.escrito.set(id, v); $(id).textContent = v; } }
  private estilo(id: string, chave: string, v: string, alvo: HTMLElement = $(id)): void { const k = id + chave; if (this.escrito.get(k) !== v) { this.escrito.set(k, v); alvo.style.setProperty(chave, v); } }
  /** Legenda do rádio. */
  legenda(t: string, seg: number): void { $('fala').textContent = t; $('legenda').classList.add('ligado'); this.fala = seg; }
  dizer(t: string, seg = 1.6): void { $('aviso').textContent = t; $('aviso').classList.add('ligado'); this.aviso = seg; }

  preparar(c: Corrida): void {
    this.escrito.clear(); $('aviso').classList.remove('ligado');
    this.linhas.length = 0; $('torre').replaceChildren(...c.carros.map(() => { const li = document.createElement('li'); li.append(...[0, 1, 2].map(() => document.createElement('span'))); this.linhas.push(li); return li; }));
    $('torre').hidden = c.carros.length < 2; $('de').textContent = `/${c.carros.length}`;
    const g = this.papel.getContext('2d', { willReadFrequently: true })!, p = c.pista, x0 = Math.min(...p.x), x1 = Math.max(...p.x), z0 = Math.min(...p.z), z1 = Math.max(...p.z), k = 270 / Math.max(x1 - x0, z1 - z0);
    // +X é a esquerda de quem larga: o mapa espelha para a reta apontar para cima.
    this.escala = (x, z) => [150 - (x - (x0 + x1) / 2) * k, 150 - (z - (z0 + z1) / 2) * k];
    g.clearRect(0, 0, 300, 300); g.lineJoin = 'round';
    for (const [cor, larg] of [['rgba(0,0,0,.6)', 11], ['#f3f2ee', 5]] as const) { g.beginPath(); for (let i = 0; i < p.n; i += 3) g.lineTo(...this.escala(p.x[i]!, p.z[i]!)); g.closePath(); g.strokeStyle = cor; g.lineWidth = larg; g.stroke(); }
    this.fundo = g.getImageData(0, 0, 300, 300);
  }

  passar(dt: number, c: Corrida): void {
    if (this.fala > 0 && (this.fala -= dt) <= 0) $('legenda').classList.remove('ligado');
    if (this.aviso > 0 && (this.aviso -= dt) <= 0) $('aviso').classList.remove('ligado');
    const q = c.eu, k = q.carro;
    this.estilo('giro', '--g', k.rotacao.toFixed(2)); this.texto('vel', String(Math.round(Math.abs(k.vx) * 3.6))); this.texto('marcha', k.vx < -0.5 ? 'R' : String(k.marcha));
    const s = q.estado === 'box' ? q.parada : null; if (!!s !== this.noBox) { this.noBox = !!s; $('jogo').classList.toggle('no-box', this.noBox); }
    if (s) { this.texto('crono', s.t.toFixed(1).replace('.', ',')); this.texto('etapa', s.fase === 'verde' ? 'Via ocupada, espere' : s.pedido.asa && s.t < s.troca * 0.87 && (s.t > s.troca * 0.13 || !s.pedido.composto) ? 'Trocando o bico' : s.fase === 'espera' || !s.pedido.composto ? `Combustível: ${s.colocados.toFixed(0)} de ${s.pedido.litros.toFixed(0)} L` : ETAPAS[s.fase]); }
    if (this.quadro++ % 6) return;
    this.texto('pos', String(q.posicao)); this.texto('volta', c.opcoes.treino ? `Volta ${q.volta + 1}` : `Volta ${Math.min(c.opcoes.voltas, q.volta + 1)} de ${c.opcoes.voltas}`);
    this.texto('agora', c.fase === 'luzes' ? '–' : relogio(q.tempoDaVolta).slice(0, -2)); this.texto('ultima', relogio(q.ultima)); this.texto('melhor', relogio(q.melhor));
    $('linha-punicao').hidden = q.punicao === 0; this.texto('punicao', `+${q.punicao} s`);
    [...$('roda').children].forEach((e, i) => { this.estilo(`r${i}`, '--c', corDoGasto(q.pneus.gasto[i]!), e as HTMLElement); this.estilo(`p${i}`, '--p', COMPOSTOS[q.pneus.composto].cor, e as HTMLElement); });
    const voltas = k.litros / c.porVolta;
    this.medida('comb', `${k.litros.toFixed(0)} L, ${voltas.toFixed(1)} voltas`, k.litros / TANQUE, voltas < 1 && q.volta < c.opcoes.voltas - 1); this.medida('bat', `${Math.round(k.bateria * 100)}%`, k.bateria, false);
    this.texto('ceu', `${c.ceu.chuva > 0.6 ? 'Chuva forte' : c.ceu.chuva > 0.05 ? 'Chuva' : c.ceu.nuvem > 0.6 ? 'Nublado' : c.opcoes.circuito === 'cidade' ? 'Céu limpo' : 'Sol'}, pista ${c.ceu.agua < 0.04 ? 'seca' : c.ceu.agua < 0.35 ? 'úmida' : 'molhada'}`);
    this.torre(c, q); this.mapa(c);
  }
  private medida(id: string, t: string, v: number, pouco: boolean): void { if (this.escrito.get(id) !== t) { this.escrito.set(id, t); $(id).querySelector('b')!.textContent = t; $(id).classList.toggle('pouco', pouco); } this.estilo(id, '--v', v.toFixed(2)); }
  private torre(c: Corrida, eu: Corredor): void {
    const lider = c.carros.find((x) => x.posicao === 1)!, minha = c.distancia(lider);
    for (const o of c.carros) {
      const li = this.linhas[o.posicao - 1]; if (!li) continue;
      const { equipe, piloto } = donoDoCarro(o.id), falta = Math.max(0, minha - c.distancia(o)) / Math.max(25, o.carro.vx), t = o.estado === 'fora' ? 'fora' : c.naVia(o) || o.estado === 'box' ? 'box' : o === lider ? 'líder' : c.fase === 'luzes' ? '' : `+${falta.toFixed(1)}`;
      const v = `${o.id}|${t}`; if (this.escrito.get(`t${o.posicao}`) === v) continue; this.escrito.set(`t${o.posicao}`, v);
      li.style.setProperty('--e', equipe.cor); li.className = `${o === eu ? 'eu' : ''} ${o.estado === 'fora' ? 'fora' : ''}`; [String(o.posicao), piloto.nome.split(' ')[1]!, t].forEach((x, i) => { li.children[i]!.textContent = x; });
    }
  }
  private mapa(c: Corrida): void {
    const g = this.papel.getContext('2d')!; if (!this.fundo) return; g.putImageData(this.fundo, 0, 0);
    for (const o of [...c.carros].sort((a, b) => Number(a === c.eu) - Number(b === c.eu))) { const [x, y] = this.escala(o.carro.x, o.carro.z); g.beginPath(); g.arc(x, y, o === c.eu ? 11 : 7, 0, 7); g.fillStyle = donoDoCarro(o.id).equipe.cor; g.fill(); g.lineWidth = o === c.eu ? 4 : 2; g.strokeStyle = o === c.eu ? '#fff' : '#15171c'; g.stroke(); }
  }
  box(p: Pedido | null, reabastece: boolean, dica: string): void {
    $('box').hidden = !p; $('pedir').textContent = p ? 'Cancelar box' : 'Box'; if (!p) return;
    [...$('box-pneus').children].forEach((b) => b.setAttribute('aria-checked', String((b as HTMLElement).dataset.v === p.composto)));
    $('box-litros').hidden = !reabastece; $('box-litros').querySelector('output')!.textContent = `${Math.round(p.litros)} litros`; $('box-dica').textContent = dica;
  }
  /** O engenheiro está chamando: o botão vira a resposta. */
  sugerir(p: Pedido | null, reabastece: boolean): void {
    const t = p ? `Aceitar box: ${COMPOSTOS[p.composto!].nome.toLowerCase()}${reabastece && p.litros > 0 ? `, ${Math.ceil(p.litros / 5) * 5} L` : ''}` : ''; if (this.escrito.get('sugere') === t) return; this.escrito.set('sugere', t);
    $('pedir').classList.toggle('chama', !!p); if (p) { $('pedir').textContent = t; $('pedir').style.setProperty('--p', COMPOSTOS[p.composto!].cor); } else if ($('box').hidden) $('pedir').textContent = 'Box';
  }
  /** Diferença para o fantasma no mesmo ponto da pista. */
  delta(seg: number | null, anulada: boolean): void {
    $('delta').hidden = seg === null && !anulada; if (seg === null && !anulada) return;
    this.texto('delta', anulada ? 'Volta anulada' : `${seg! < 0 ? '−' : '+'}${Math.abs(seg!).toFixed(2).replace('.', ',')}`); $('delta').className = anulada ? 'nula' : seg! < 0 ? 'frente' : '';
  }
  /** Pontos do campeonato ao lado do resultado. */
  pontos(lista: readonly { id: number; pontos: number }[] | null, eu: number): void {
    $('pontos').hidden = !lista; $('fim').classList.toggle('com-pontos', !!lista); if (!lista) return;
    $('pontos-tabela').replaceChildren(...lista.map((x, i) => { const tr = novo('tr', x.id === eu ? 'eu' : ''), d = donoDoCarro(x.id); tr.append(novo('td', '', String(i + 1)), novo('td', '', d.piloto.nome), novo('td', '', String(x.pontos))); return tr; }));
  }
  /** Vídeo da festa atrás do resultado, para quem chega ao pódio. */
  festa(e: EquipeId | null): void {
    const v = $<HTMLVideoElement>('festa'); $('fim').classList.toggle('com-festa', !!e); v.hidden = !e; if (!e) { v.pause(); v.removeAttribute('src'); return; }
    v.src = `./video/podio-${e}.mp4`; v.play().catch(() => { /* sem o vídeo, fica o fundo escuro */ });
  }
  fim(r: readonly Resultado[], eu: number): void {
    const lugar = r.findIndex((x) => x.id === eu) + 1, meu = r[lugar - 1]!, lider = r[0]!.total ?? 0;
    $('fim-titulo').textContent = meu.total === null ? 'Acabou o combustível' : lugar === 1 ? 'Vitória!' : `${lugar}º lugar`;
    $('fim-tabela').replaceChildren(...r.map((x, i) => { const tr = document.createElement('tr'); if (x.id === eu) tr.className = 'eu'; const d = donoDoCarro(x.id); [String(i + 1), `${d.piloto.nome} (${d.equipe.nome})`, x.total === null ? 'abandonou' : i === 0 ? relogio(x.total) : x.volta < r[0]!.volta ? `+${r[0]!.volta - x.volta} volta${r[0]!.volta - x.volta > 1 ? 's' : ''}` : `+${(x.total - lider).toFixed(3)}${x.punicao ? ` (punição de ${x.punicao} s)` : ''}`, relogio(x.melhor), String(x.paradas)].forEach((t) => { const td = document.createElement('td'); td.textContent = t; tr.append(td); }); return tr; }));
  }
}
const NOTAS = [['velocidade', 'Reta'], ['curva', 'Curva'], ['pneus', 'Pneus'], ['boxes', 'Boxes']] as const;
const novo = <K extends keyof HTMLElementTagNameMap>(k: K, classe = '', texto = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(k); if (classe) e.className = classe; if (texto) e.textContent = texto; return e; };
/** Escolha de equipe: um cartaz por equipe; o eleito abre e mostra as notas e os dois pilotos. */
export function cartazes(lista: readonly Equipe[], equipe: EquipeId, piloto: 0 | 1, muda: (e: EquipeId, p: 0 | 1) => void): void {
  const pai = $('equipes'); let agora = equipe, quem = piloto; const pintar: (() => void)[] = [], escolher = (e: EquipeId, p: 0 | 1): void => { agora = e; quem = p; for (const f of pintar) f(); muda(e, p); };
  pai.replaceChildren(...lista.map((e) => {
    const c = novo('div', 'cartaz'), img = novo('img'), abre = novo('button', 'abre'), ficha = novo('div', 'ficha'), dl = novo('dl'), duo = novo('div', 'duo'); c.style.setProperty('--e', e.cor);
    img.src = `./arte/equipe-${e.id}.webp`; img.alt = ''; img.width = 800; img.height = 1000; img.addEventListener('error', () => { img.hidden = true; });
    abre.type = 'button'; abre.setAttribute('role', 'radio'); abre.setAttribute('aria-label', `${e.nome}: ${e.pilotos.map((p) => p.nome).join(' e ')}`); abre.addEventListener('click', () => { if (agora !== e.id) escolher(e.id, 0); });
    dl.append(...NOTAS.map(([k, n]) => { const d = novo('div'), i = novo('i'); i.style.setProperty('--v', String(e.notas[k])); d.append(novo('dt', '', n), i); return d; }));
    duo.setAttribute('role', 'radiogroup'); duo.setAttribute('aria-label', 'Piloto'); const bs = e.pilotos.map((p, k) => { const b = novo('button', '', p.nome); b.type = 'button'; b.setAttribute('role', 'radio'); b.append(novo('small', '', `Número ${p.numero}`)); b.addEventListener('click', () => escolher(e.id, k as 0 | 1)); return b; }); duo.append(...bs);
    ficha.append(novo('strong', '', e.nome), dl, duo); c.append(img, abre, ficha);
    pintar.push(() => { const sim = agora === e.id; c.classList.toggle('eleito', sim); abre.setAttribute('aria-checked', String(sim)); bs.forEach((b, k) => b.setAttribute('aria-checked', String(sim && quem === k))); }); return c;
  })); for (const f of pintar) f();
}
export function opcoes<T extends string | number>(id: string, lista: readonly { v: T; nome: string; sub?: string; cor?: string; tinta?: string; desenho?: string }[], atual: T, muda: (v: T) => void): void {
  const pai = $(id); pai.querySelectorAll('[role=radio]').forEach((x) => x.remove());
  for (const o of lista) {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(o.v === atual)); b.dataset.v = String(o.v); if (o.cor) { b.style.setProperty('--e', o.cor); b.style.setProperty('--t', o.tinta ?? '#fff'); }
    if (o.desenho) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '-50 -50 1000 1300'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', o.desenho); s.append(p); b.append(s); }
    b.append(o.nome); if (o.sub) { const s = document.createElement('small'); s.textContent = o.sub; b.append(s); }
    b.addEventListener('click', () => { for (const x of pai.querySelectorAll('[role=radio]')) x.setAttribute('aria-checked', String(x === b)); muda(o.v); }); pai.append(b);
  }
}
export const pneus = (Object.keys(COMPOSTOS) as Composto[]).map((v) => ({ v, nome: COMPOSTOS[v].nome, cor: COMPOSTOS[v].cor }));
