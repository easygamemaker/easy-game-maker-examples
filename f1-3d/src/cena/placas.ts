/** Placas de propaganda do muro: dez painéis de 4 m com marcas inventadas. */
import * as THREE from 'three';
const PAINEIS: readonly (readonly [string, string, string])[] = [['CAFEZAL', '#7a1512', '#f7ecd9'], ['PNEUGIRO', '#e0901a', '#17130f'], ['FORMULA Z', '#14171c', '#f2b52a'], ['VENTOSUL', '#123b63', '#dff1ff'], ['RADIOMAR', '#0f6b6a', '#ffffff'], ['FERROLHO', '#b3261e', '#ffffff'], ['ERVA BOA', '#1d5a2c', '#e6f4a4'], ['TRILHAR', '#e9e4d6', '#1a2430'], ['NUVEM CLARA', '#2c6fa8', '#ffffff'], ['PNEUGIRO', '#17130f', '#e0901a']];
export function placas(muro: string): THREE.CanvasTexture {
  const t = document.createElement('canvas'), w = 410, h = 128; t.width = w * 10; t.height = h; const c = t.getContext('2d')!; c.fillStyle = muro; c.fillRect(0, 0, t.width, h);
  PAINEIS.forEach(([nome, fundo, letra], i) => {
    const x = i * w; c.fillStyle = fundo; c.fillRect(x + 3, 6, w - 6, h - 30); c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(x + 3, 6, w - 6, 5); c.fillStyle = letra; c.font = '800 88px "Saira Extra Condensed", "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(nome, x + w / 2, 60, w - 50);
    c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(x, 0, 3, h); });
  const s = c.createLinearGradient(0, h - 34, 0, h); s.addColorStop(0, 'rgba(25,22,16,0)'); s.addColorStop(1, 'rgba(25,22,16,.55)'); c.fillStyle = s; c.fillRect(0, h - 34, t.width, 34);
  const r = new THREE.CanvasTexture(t); r.colorSpace = THREE.SRGBColorSpace; r.wrapS = THREE.RepeatWrapping; r.anisotropy = 8; return r;
}
