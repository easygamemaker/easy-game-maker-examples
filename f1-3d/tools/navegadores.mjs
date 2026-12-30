// Abre o pacote dentro de uma moldura no Firefox e no Safari (WebKit), joga e confere erros. Com EXECUTAVEL=caminho usa um navegador já instalado. Uso: node tools/navegadores.mjs <pasta> <firefox|webkit>
import { firefox, webkit } from 'playwright';
import { preview } from 'vite';
const [pasta, qual] = process.argv.slice(2), s = await preview({ preview: { port: 0 }, logLevel: 'error' }), base = `http://localhost:${s.httpServer.address().port}`, erros = []; let n;
try {
  n = await { firefox, webkit }[qual].launch({ headless: true, ...(process.env.EXECUTAVEL ? { executablePath: process.env.EXECUTAVEL } : {}) }); const p = await n.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => erros.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); }); p.on('response', (r) => { if (r.status() >= 400) erros.push(`${r.status()} ${r.url()}`); });
  await p.setContent(`<style>html,body,iframe{margin:0;border:0;width:100%;height:100%}</style><iframe allow="autoplay" src="${base}/"></iframe>`); const f = await (await p.waitForSelector('iframe')).contentFrame();
  await f.waitForFunction(() => window.pronto, null, { timeout: 45000 }); await p.screenshot({ path: `${pasta}/${qual}-0.png` });
  for (const b of ['#entrar', '#modo-rapida', '#seguir', '#correr']) { await f.evaluate((q) => { setTimeout(() => document.querySelector(q).click(), 0); }, b); await p.waitForTimeout(900); } await p.mouse.click(640, 300); await p.keyboard.down('KeyW'); const q = await f.evaluate(() => new Promise((ok) => { let n = 0; const t = performance.now(), v = () => { n++; performance.now() - t < 12000 ? requestAnimationFrame(v) : ok((n / 12).toFixed(0)); }; requestAnimationFrame(v); })); console.log(qual, q, 'quadros por segundo'); await p.screenshot({ path: `${pasta}/${qual}-1.png` });
  console.log(qual, JSON.stringify(await f.evaluate(() => ({ v: jogo.corrida.eu.carro.vx, som: jogo.som.ctx.state, musica: jogo.som.tocando?.nome, contínuos: jogo.som.fundo.size, placa: jogo.desenhista.getContext().getParameter(7937) }))));
} catch (e) { console.log(qual, String(e).slice(0, 600)); } finally { console.log(qual, [...new Set(erros)].slice(0, 6).join('\n') || 'sem erros'); await n?.close(); s.httpServer.closeAllConnections?.(); await s.close(); }
