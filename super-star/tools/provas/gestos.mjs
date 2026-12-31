/** Filma os gestos em câmera lenta e monta folhas. node tools/provas/gestos.mjs <pasta> gesto[:angulo[:distancia]] ... */
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright'; import sharp from 'sharp';
const [pasta, ...lista] = process.argv.slice(2); setTimeout(() => { console.log('tempo esgotado'); process.exit(1); }, 100_000).unref();
const nav = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
try {
  const p = await nav.newPage({ viewport: { width: 960, height: 540 } }); p.on('console', (m) => m.text().startsWith('escorrega') && console.log(m.text())); p.on('pageerror', (e) => console.log('ERRO', String(e).slice(0, 500)));
  await p.goto('http://127.0.0.1:5270/tools/provas/gestos.html'); await p.waitForFunction(() => window.pronto, null, { timeout: 40_000 });
  console.log(JSON.stringify(await p.evaluate(() => window.medidas), null, 1));
  for (const item of lista) {
    const [nome, az = '90', perto = '6'] = item.split(':'), d = path.join(pasta, nome); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true });
    const fotos = await p.evaluate(({ nome, az, perto }) => Array.from({ length: window.total(nome) }, (_, i) => window.quadro(nome, i, az, perto)), { nome, az: +az, perto: +perto });
    fotos.forEach((f, i) => fs.writeFileSync(path.join(d, `${String(i).padStart(4, '0')}.jpg`), Buffer.from(f.split(',')[1], 'base64')));
    const N = 12, partes = await Promise.all(Array.from({ length: N }, async (_, k) => ({ input: await sharp(Buffer.from(fotos[Math.round(k * (fotos.length - 1) / (N - 1))].split(',')[1], 'base64')).resize(400).toBuffer(), left: (k % 4) * 400, top: Math.floor(k / 4) * 225 })));
    await sharp({ create: { width: 1600, height: 675, channels: 3, background: '#000' } }).composite(partes).jpeg({ quality: 85 }).toFile(path.join(pasta, `${nome}.jpg`));
  }
} finally { await nav.close(); }
