/** Capa, ícone e capturas da página do Play, tirados do próprio jogo. node tools/provas/loja.mjs [capa|capturas] */
import { mkdirSync, readFileSync } from 'node:fs'; import { chromium } from 'playwright'; import sharp from 'sharp';
const qual = process.argv[2]; setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 170_000).unref(); mkdirSync('store', { recursive: true }); mkdirSync('tools/.cache/loja', { recursive: true });
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--force_low_power_gpu', '--mute-audio'] });
const abrir = async (consulta, width = 1600, height = 900) => { const p = await nav.newPage({ viewport: { width, height } }); p.on('pageerror', (e) => console.log('ERRO', e.message)); await p.goto(`http://127.0.0.1:5270/?${consulta}`); await p.waitForFunction(() => window.pronto, null, { timeout: 45_000 }); return p; };
/** Anda sem desenhar até a condição valer, e desenha os últimos passos para a câmera assentar. */
const ate = (p, condicao, mais = 0) => p.evaluate(({ condicao, mais }) => { const j = window.jogo, g = j.game.engine, r = g.renderer, d = r.render, vale = new Function('m', `return ${condicao}`); g.stop(); r.render = () => {}; let n = 0; while (n++ < 60000 && !vale(j.m)) g.step(1 / 60); for (let i = 0; i < mais; i++) g.step(1 / 60); r.render = d; g.step(1 / 60); return [n, j.m.fase, j.m.placar]; }, { condicao, mais });
/** Lance de área com bastante gente em volta da bola. */
const CHEIA = (t) => `m.tempo > ${t} && m.fase === 'jogo' && m.dono && Math.abs(m.dono.x) > 30 && Math.abs(m.dono.z) < 20 && m.atletas.filter((p) => Math.hypot(p.x - m.dono.x, p.z - m.dono.z) < 13).length > 6`;
const falta = (p, penalti) => p.evaluate((penalti) => { const m = window.jogo.m, s = m.sentido[0]; Object.assign(m, { fase: 'parando', faseT: 9, tiro: null, dono: null, naMao: null, parada: { tipo: penalti ? 'penalti' : 'falta', time: 0, x: s * (penalti ? 41.5 : 30), z: penalti ? 0 : 6, t: 0, cobrador: -1, indireta: false, mira: null, corrida: null, bate: null, toque: null } }); }, penalti);
const captura = async (p, i) => { await p.screenshot({ path: `store/screenshot-${i}.jpg`, type: 'jpeg', quality: 88 }); await p.close(); };
try {
  if (qual !== 'capturas') {
    const p = await abrir('robo&semente=8&segundos=1500&clima=noite', 2400, 1800); console.log(await ate(p, "m.fase === 'gol' && m.faseT > 2.4")); await p.evaluate(() => { document.getElementById('tela').style.visibility = 'hidden'; }); await p.screenshot({ path: 'tools/.cache/loja/capa.png' }); await p.close();
    // O nome entra por cima, com a mesma letra das telas do jogo.
    const foto = sharp('tools/.cache/loja/capa.png'), fundo = (await foto.clone().extract({ left: 412, top: 112, width: 1650, height: 1237 }).resize(1600, 1200).jpeg({ quality: 95 }).toBuffer()).toString('base64'), letra = readFileSync('node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2').toString('base64'), c = await nav.newPage({ viewport: { width: 1600, height: 1200 } });
    await c.setContent(`<style>@font-face{font-family:A;src:url(data:font/woff2;base64,${letra})}body{margin:0;width:1600px;height:1200px;background:linear-gradient(#07140ee6,#07140e99 34%,#07140e00 52%),url(data:image/jpeg;base64,${fundo});color:#fff;font:400 214px/1.06 A;text-transform:uppercase}h1{position:absolute;left:80px;top:44px;margin:0;font:inherit}span{display:block;color:#ffd23f}</style><h1>Super Star<span>Football</span></h1>`); await c.evaluate(() => document.fonts.ready); await sharp(await c.screenshot()).jpeg({ quality: 88 }).toFile('store/cover.jpg'); await c.close();
    await foto.clone().extract({ left: 990, top: 590, width: 470, height: 470 }).resize(512, 512).png().toFile('store/icon.png');
  }
  if (qual !== 'capa') {
    let p = await abrir('direto&semente=5&clima=noite'); await falta(p, false); await ate(p, "m.fase === 'cobranca'", 40); await captura(p, 1);
    p = await abrir('robo&semente=8&segundos=1500&clima=dia'); console.log(await ate(p, "m.fase === 'gol' && m.faseT > 3.4")); await captura(p, 2);
    p = await abrir('robo&semente=9&clima=dia&estadio=monumental&camera=perto'); await ate(p, CHEIA(14)); await captura(p, 3);
    p = await abrir('direto&semente=5&clima=dia'); await falta(p, true); await ate(p, "m.fase === 'cobranca'", 40); await captura(p, 4);
    p = await abrir('semente=5'); await p.locator('#entrar').click(); await p.locator('#modos [data-liga=brasil]').click(); await p.locator('#camp-ir').click(); await p.waitForTimeout(600); await captura(p, 5);
    p = await abrir('robo&semente=12&clima=chuva&estadio=vila&camera=perto'); await ate(p, CHEIA(10)); await captura(p, 6);
  }
} finally { await nav.close(); }
