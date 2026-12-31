// Cliente do fal.ai com teto de gasto, registro persistente e cache por conteúdo.
// A chave vem só da variável de ambiente FAL_KEY: nunca é impressa nem gravada.
import { fal } from '@fal-ai/client';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CACHE = join(RAIZ, 'tools', '.cache');
const REGISTRO = join(CACHE, 'gastos.json');
// Aprovado em 31/12/2026: US$ 70 no jogo inteiro, liberados por etapa. Só o dono libera a etapa seguinte.
// Até a etapa 2 e os campeonatos foram US$ 5,25; a etapa 3 libera mais US$ 17,70.
const LIBERADO_USD = 5.25 + 17.7, TETO_USD = Math.min(70, LIBERADO_USD);
mkdirSync(CACHE, { recursive: true });

const lerJson = (p, vazio) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : vazio);
export const gastos = () => lerJson(REGISTRO, { totalUsd: 0, itens: [] });
let reservado = 0;

function anotar(item) {
  const g = gastos();
  const novo = { totalUsd: Math.round((g.totalUsd + item.custo) * 1e4) / 1e4, itens: [...g.itens, item] };
  writeFileSync(REGISTRO, JSON.stringify(novo, null, 2));
  return novo.totalUsd;
}

function erroSeguro(e) {
  const corpo = e?.body?.detail ?? e?.body?.message ?? e?.message ?? 'erro desconhecido';
  const texto = typeof corpo === 'string' ? corpo : JSON.stringify(corpo);
  const chave = process.env.FAL_KEY;
  return `${e?.status ?? ''} ${chave ? texto.split(chave).join('[oculta]') : texto}`.trim().slice(0, 400);
}

/** Todo endereço de arquivo na resposta, com o caminho até ele, para nenhum resultado se perder. */
function arquivosDe(valor, caminho = '') {
  if (!valor || typeof valor !== 'object') return [];
  if (typeof valor.url === 'string') return [{ caminho: valor.map_type ?? caminho, url: valor.url }];
  return Object.entries(valor).flatMap(([k, v]) => arquivosDe(v, caminho ? `${caminho}.${k}` : k));
}

export async function enviar(arquivo) {
  const tipo = { '.png': 'image/png', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4', '.jpg': 'image/jpeg' }[extname(arquivo)];
  return fal.storage.upload(new File([readFileSync(arquivo)], basename(arquivo), { type: tipo }));
}

async function baixar(url, tentativas = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`download ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (i >= tentativas) throw e;
      await new Promise((ok) => setTimeout(ok, 1500 * i));
    }
  }
}

/**
 * Roda uma geração. `arquivos` ({ campo: caminho }) são enviados e entram na chave do cache pelo
 * conteúdo. Não repete sozinha uma chamada que falhou: ela pode ter sido cobrada.
 */
const emCurso = new Map();
export function gerar(pedido) {
  // Duas etapas podem pedir a mesma geração ao mesmo tempo: a segunda espera a primeira.
  const id = JSON.stringify([pedido.modelo, pedido.entrada, pedido.arquivos]);
  if (!emCurso.has(id)) emCurso.set(id, gerarUma(pedido));
  return emCurso.get(id);
}

const digerir = (p) => (Array.isArray(p) ? p.map(digerir) : createHash('sha256').update(readFileSync(p)).digest('hex'));
const mandar = (p) => (Array.isArray(p) ? Promise.all(p.map(enviar)) : enviar(p));

async function gerarUma({ nome, modelo, entrada, arquivos = {}, custo }) {
  const hashes = Object.fromEntries(Object.entries(arquivos).map(([k, p]) => [k, digerir(p)]));
  const chave = createHash('sha256').update(JSON.stringify([modelo, entrada, hashes])).digest('hex').slice(0, 20);
  const pasta = join(CACHE, `${nome}-${chave}`);
  const pronto = lerJson(join(pasta, 'resultado.json'), null);
  // A pasta do jogo pode ter mudado de lugar desde a geração.
  if (pronto) return { ...pronto, arquivos: pronto.arquivos.map((f) => join(pasta, basename(f))), pasta, custo: 0 };
  if (!process.env.FAL_KEY) throw new Error('FAL_KEY não está no ambiente');
  const total = gastos().totalUsd + reservado + custo;
  if (total > TETO_USD + 1e-9) throw new Error(`teto: ${nome} levaria o gasto a US$ ${total.toFixed(2)} de ${TETO_USD}`);
  reservado += custo;
  try {
    const enviados = Object.fromEntries(await Promise.all(Object.entries(arquivos).map(async ([k, p]) => [k, await mandar(p)])));
    // Já pago e perdido no download? Busca de novo pelo número do pedido, sem custo.
    const pago = gastos().itens.findLast((i) => i.nome === nome && i.modelo === modelo && i.chave === chave);
    const r = pago
      ? await fal.queue.result(modelo, { requestId: pago.id })
      : await fal.subscribe(modelo, { input: { ...entrada, ...enviados }, logs: false });
    const soma = pago ? gastos().totalUsd : anotar({ nome, chave, modelo, custo, id: r.requestId, data: new Date().toISOString() });
    mkdirSync(pasta, { recursive: true });
    const vistos = new Map();
    for (const [i, a] of arquivosDe(r.data).entries()) {
      if (vistos.has(a.url)) continue;
      const ext = extname(new URL(a.url).pathname) || '.bin';
      const destino = join(pasta, `${String(i).padStart(2, '0')}-${a.caminho.replace(/[^\w]+/g, '_')}${ext}`);
      writeFileSync(destino, await baixar(a.url));
      vistos.set(a.url, destino);
    }
    const resultado = { nome, modelo, entrada, arquivos: [...vistos.values()] };
    writeFileSync(join(pasta, 'resultado.json'), JSON.stringify(resultado, null, 2));
    console.log(`ok ${nome} (US$ ${custo.toFixed(2)}; total ${soma.toFixed(2)})`);
    return { ...resultado, pasta, custo };
  } catch (e) {
    throw new Error(`${nome}: ${erroSeguro(e)}`);
  } finally {
    reservado -= custo;
  }
}
