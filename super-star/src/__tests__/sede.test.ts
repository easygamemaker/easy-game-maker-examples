import { describe, expect, test } from 'vitest';
import { TIMES } from '../dados/times.ts';
import { CLIMAS, climaDe, ESTADIOS, estadioDe } from '../jogo/sede.ts';

describe('sede da partida', () => {
  test('cada time tem sempre o mesmo estádio, e os três são usados', () => { expect(new Set(TIMES.map(estadioDe)).size).toBe(ESTADIOS.length); for (const t of TIMES) expect(estadioDe(t)).toBe(estadioDe({ ...t })); });
  test('time forte não joga no campo pequeno', () => { for (const t of TIMES.filter((x) => x.forca >= 0.78)) expect(estadioDe(t)).not.toBe('vila'); });
  test('o clima se repete na mesma rodada e varia entre rodadas', () => { expect(climaDe(7, 3)).toBe(climaDe(7, 3)); expect(new Set(Array.from({ length: 38 }, (_, i) => climaDe(7, i))).size).toBe(CLIMAS.length); });
});
