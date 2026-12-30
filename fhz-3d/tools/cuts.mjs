// Which frames of each clip go to the game. `tall` is the height on screen of the whole drawing of the first frame.
const range = (from, to, by = 1) => Array.from({ length: Math.floor((to - from) / by) + 1 }, (_, i) => from + i * by);

/** The pulp: every frame while it bursts, then fewer and fewer. */
const splash = (hit) => [...range(hit - 3, hit + 14), ...range(hit + 16, hit + 40, 2), ...range(hit + 43, 95, 4)].filter((n) => n < 96);
const fruit = (id, key, tall, middle, powers, hit) => ({ key, tall, middle, anims: {
  parada: { clip: `${id}-parada`, density: 1.3, frames: range(0, 93, 3), loop: true },
  poder: { clip: `${id}-poder`, density: 1.3, frames: powers },
  estouro: { clip: `${id}-estouro`, density: 0.9, frames: splash(hit) },
} });
/** `hit` is the frame where the blow lands: before it there is nothing to see. */
const zombie = (id, key, tall, hit) => ({ key, tall, anims: {
  andar: { clip: `${id}-andar`, density: 1.3, cycle: [16, 54], every: 1 },
  morte: { clip: `${id}-morte`, density: 1.1, frames: [...range(hit, hit + 34), ...range(hit + 36, 120, 2), 124, 130] },
} });

/** Someone shot from the cannon, seen from above. */
const shot = (id, key) => ({ key, tall: 250, middle: 0.42, anims: { voo: { clip: `${id}-voo`, density: 1.3, frames: range(0, 93, 3), loop: true } } });

/** character -> { key, tall, foot | middle, anims }. Frames are numbers of the clip, which has 24 per second. */
export const CUTS = {
  normal: { key: 'magenta', tall: 200, anims: {
    andar: { clip: 'normal-andar', cycle: [42, 54], every: 1 },
    morte: { clip: 'normal-morte', density: 1.25, frames: [...range(8, 62), 66, 72, ...range(80, 118), 122] },
  } },
  velho: zombie('velho', 'green', 190, 12),
  gordo: zombie('gordo', 'green', 206, 14),
  kid: zombie('kid', 'green', 180, 7),
  mulher: zombie('mulher', 'blue', 194, 10),
  fortao: zombie('fortao', 'blue', 214, 20),
  laranja: fruit('laranja', 'magenta', 134, 0.56, [...range(10, 60), ...range(62, 90, 2)], 29),
  melancia: fruit('melancia', 'blue', 168, 0.6, range(68, 95), 26),
  maca: fruit('maca', 'blue', 134, 0.56, [...range(28, 44), ...range(46, 94, 2)], 26),
  abacaxi: fruit('abacaxi', 'magenta', 190, 0.62, [...range(30, 44), ...range(46, 94, 2)], 26),
  coco: fruit('coco', 'magenta', 158, 0.52, [...range(22, 46), ...range(50, 94, 4)], 26),
  melao: fruit('melao', 'magenta', 156, 0.5, [...range(38, 54), ...range(68, 94, 3)], 24),
  mamao: fruit('mamao', 'magenta', 160, 0.55, [...range(18, 44), ...range(48, 94, 4)], 36),
  // The orange seen from above. Each clip has its own size of the picture, but the ball is always the same.
  queda: { key: 'magenta', tall: 165, middle: 0.6, still: true, anims: {
    queda: { clip: 'laranja-queda', density: 1.3, frames: range(0, 93, 3), loop: true },
    batida: { clip: 'laranja-batida', density: 1.3, frames: range(2, 70, 2) },
    abre: { clip: 'laranja-abre', density: 1.2, frames: range(6, 70, 2) },
    folha: { clip: 'laranja-folha', density: 1.2, tall: 391, middle: 0.83, x: 671, frames: range(0, 93, 3), loop: true },
  } },
  'normal-voo': shot('normal', 'green'),
  'kid-voo': shot('kid', 'green'),
  'gordo-voo': shot('gordo', 'green'),
};
