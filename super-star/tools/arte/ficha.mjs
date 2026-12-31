// Separa a ficha (frente, lado, costas) em três imagens do mesmo tamanho, achando os vãos vazios.
import { join } from 'node:path';
import sharp from 'sharp';
export async function recortar(arquivo, pasta, nome, espelhar = false) {
  const { data, info } = await sharp(arquivo).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;
  const cheio = [];
  for (let x = 0; x < w; x++) { let n = 0; const f = (4 * w + x) * c; for (let y = 0; y < h; y += 2) { const o = (y * w + x) * c; if (Math.abs(data[o] - data[f]) + Math.abs(data[o + 1] - data[f + 1]) + Math.abs(data[o + 2] - data[f + 2]) > 60) n++; } cheio.push(n > 4); }
  let blocos = []; let ini = -1;
  for (let x = 0; x <= w; x++) { if (cheio[x] && ini < 0) ini = x; if (!cheio[x] && ini >= 0) { blocos.push([ini, x]); ini = -1; } }
  blocos = blocos.reduce((r, b) => { const u = r.at(-1); if (u && b[0] - u[1] < w * 0.012) u[1] = b[1]; else r.push([...b]); return r; }, []).filter((b) => b[1] - b[0] > w * 0.05);
  if (blocos.length !== 3) throw new Error(`${nome}: esperava 3 vistas, achei ${blocos.length} (${JSON.stringify(blocos)})`);
  const lado = Math.min(h, Math.max(...blocos.map((b) => b[1] - b[0])) + 80);
  return Promise.all(blocos.map(async ([a, b], i) => {
    const m = Math.round((a + b) / 2), e = Math.max(0, m - Math.round(lado / 2)), l = Math.min(lado, w - e);
    const destino = join(pasta, `${nome}-${['frente', 'lado', 'costas'][i]}.png`);
    // Só o próprio corpo na janela: o vizinho pode invadir a borda do recorte.
    const de = Math.max(e, i ? Math.round((blocos[i - 1][1] + a) / 2) : 0), ate = Math.min(e + l, i < 2 ? Math.round((b + blocos[i + 1][0]) / 2) : w);
    // O perfil tem de olhar para a esquerda: quem saiu ao contrário é espelhado.
    await sharp(arquivo).extract({ left: de, top: 0, width: ate - de, height: h }).flop(espelhar && i === 1).resize({ width: 1400, height: 1400, fit: 'contain', background: { r: data[0], g: data[1], b: data[2] } }).png().toFile(destino);
    return destino;
  }));
}
