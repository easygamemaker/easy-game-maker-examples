import { describe, expect, test } from 'vitest';
import { DUPLAS, FICHAS, LOCAIS, dupla, rival } from '../jogo/equipes.ts';
import { Partida } from '../jogo/partida.ts';

const arquivos = new Set(Object.keys(import.meta.glob('/public/**/*')));
const existe = (c: string): boolean => arquivos.has(`/${c}`);

describe('duplas e quadras', () => {
  test('cada atleta joga em uma só dupla e tem modelo pronto', () => {
    const ids = DUPLAS.flatMap((d) => d.atletas);
    expect(new Set(ids).size).toBe(8);
    expect([...ids].sort()).toEqual(Object.keys(FICHAS).sort());
    for (const id of ids) expect(existe(`public/modelos/${id}.glb`), id).toBe(true);
  });
  test('o adversário nunca é a própria dupla, e as três quadras trazem três adversários', () => {
    for (const d of DUPLAS) {
      const rivais = LOCAIS.map((l) => rival(d.id, l.id));
      expect(rivais).not.toContain(d.id);
      expect(new Set(rivais).size).toBe(3);
    }
  });
  test('toda quadra tem horizonte e música no pacote', () => {
    for (const l of LOCAIS) { expect(existe(`public/tex/horizonte-${l.id}.webp`)).toBe(true); expect(existe(`public/som/musica-${l.id}.mp3`)).toBe(true); }
  });
  test('quem está no chão cede espaço a quem está no ar', () => {
    const p = new Partida({ duplas: [dupla('alvorada').atletas, dupla('vila').atletas], segundos: 120, semente: 1, treino: false });
    const parado = { mx: 0, mz: 0, arrancar: false, arremessar: false, passar: false, roubar: false };
    for (let i = 0; i < 240; i++) p.passar(p.atletas.map(() => parado));
    const a = p.atletas[0]!, b = p.atletas[2]!;
    p.atletas[1]!.x = -8; p.atletas[3]!.x = -8; p.atletas[3]!.z = 4;
    a.gesto = null; b.gesto = null; a.x = 6.6; a.z = 0; a.vx = 6; a.vz = 0; a.folego = 1; (p as unknown as { dar(x: typeof a): void }).dar(a);
    p.passar(p.atletas.map((x) => (x === a ? { ...parado, mx: 1, arrancar: true, arremessar: true } : parado)));
    b.x = a.x + 1; b.z = 0.05; b.vx = b.vz = 0;
    let perto = 9;
    for (let i = 0; i < 70; i++) { p.passar(p.atletas.map((x) => (x === a ? { ...parado, mx: 1, arrancar: true, arremessar: true } : parado))); if (i > 25) perto = Math.min(perto, Math.hypot(a.x - b.x, a.z - b.z)); }
    expect(perto).toBeGreaterThan(0.3);
  });
});
