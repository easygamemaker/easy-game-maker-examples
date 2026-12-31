import { existsSync } from 'node:fs';
import { describe, expect, test, vi } from 'vitest';
import type { Game } from 'easy-game-maker/3d';
import { criarSom } from '../som/som.ts';
import { doTime, TODAS } from '../som/falas.ts';

/** Um motor de som de mentira, que anota o que foi carregado e tocado. */
function motor(falha = false): { game: Game; trazidos: string[]; arquivos: string[]; tocados: string[]; parou: () => number } {
  const trazidos: string[] = [], arquivos: string[] = [], tocados: string[] = []; let paradas = 0;
  const audio = { volume: 0, tone: vi.fn(() => { tocados.push('nota'); }), noise: vi.fn(() => { tocados.push('chiado'); }), play: (n: string) => { tocados.push(n); return { stop: () => { paradas++; } }; }, load: async (f: Record<string, string>) => { trazidos.push(...Object.keys(f)); arquivos.push(...Object.values(f)); return falha ? Object.keys(f) : []; } };
  return { game: { audio } as unknown as Game, trazidos, arquivos, tocados, parou: () => paradas };
}
describe('som', () => {
  test('nenhuma gravação toma o nome de outra, e todas existem', async () => { const t = motor(), s = criarSom(t.game); await s.carregar(); await s.trazerTimes(['nacoes-bra', 'brasil-rrn', '']); expect(new Set(t.trazidos).size).toBe(t.trazidos.length); expect(t.arquivos.filter((a) => !existsSync(`public/${a}`))).toEqual([]); expect(TODAS.filter((f) => !existsSync(`public/som/voz/${f.id}.mp3`))).toEqual([]); });
  test('o gol toca a torcida, e a fala toca a voz', async () => { const t = motor(), s = criarSom(t.game); await s.carregar(); s.tocar('gol'); s.falar('gol-1', false); expect(t.tocados).toEqual(['gol-1', 'voz-gol-1']); });
  test('a fala importante cala a anterior', async () => { const t = motor(), s = criarSom(t.game); await s.carregar(); s.falar('chute-1', false); s.falar('gol-2', true); expect(t.parou()).toBe(1); s.falar(doTime('nacoes-bra'), false); expect(t.tocados).toHaveLength(2); });
  test('sem as gravações, valem os sons feitos na hora', async () => { const t = motor(true), s = criarSom(t.game); await s.carregar(); for (const n of ['chute', 'toque', 'trave', 'rede', 'luva', 'corpo', 'apito', 'apitoFim', 'gol', 'uuh']) { const antes = t.tocados.length; s.tocar(n); expect(t.tocados.length).toBeGreaterThan(antes); } s.falar('gol-1', true); expect(t.tocados).not.toContain('voz-gol-1'); s.ambiente(0.5, true); });
  test('os ambientes se emendam sem empilhar', async () => { const t = motor(), s = criarSom(t.game); await s.carregar(); let agora = 1000; const r = vi.spyOn(performance, 'now').mockImplementation(() => agora); for (; agora < 61_000; agora += 100) s.ambiente(0.3, true); r.mockRestore(); expect(t.tocados.filter((n) => n.startsWith('ambiente')).length).toBe(6); expect(t.tocados.filter((n) => n.startsWith('chuva')).length).toBe(13); expect(t.tocados.some((n) => n.startsWith('batuque'))).toBe(true); });
});
