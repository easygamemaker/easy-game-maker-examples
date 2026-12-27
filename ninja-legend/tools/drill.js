// Runs inside the page, after capture.js and pilot.js. Tries every move of the game with real keyboard and mouse
// events, one small room per move, checks the outcome and films it. Start with window.__drill().
window.__drill = async (only) => {
  const p = window.__pilot;
  const scene = window.__app.scenes.current;
  const home = scene.params;
  const W = 34;
  const line = (marks = {}) => [...Array(W)].map((_, i) => (i === 0 || i === W - 1 ? '#' : marks[i] ?? '.')).join('');
  const room = (floor, up = {}, guards = [], more = {}) => ({
    id: 'drill', name: 'drill', par: 100, guards, ...more,
    map: [...Array(11)].map((_, i) => line(up[10 - i])).concat(line(floor), ...Array(3).fill('#'.repeat(W))),
  });
  let seen = {};
  const react = scene.react.bind(scene);
  scene.react = (e) => { seen[e.kind] = (seen[e.kind] ?? 0) + 1; react(e); };
  const enter = async (def) => { p.hold(); p.mouse('up', 0, 0, 0); scene.params = { ...home, room: def }; scene.start(); seen = {}; await p.wait(12); };
  const film = (count = 6, every = 4) => window.__capture({ every, count, cols: 6, width: 320, crop: { w: 960, h: 540 } });
  const w = () => p.world();
  const g = (i = 0) => w().guards[i];
  const aimAt = async (x, y) => { p.mouse('move', x, y); await p.wait(2); };
  const strike = async (x, y) => { await aimAt(x, y); await p.tap('j', 3); };
  const throwAt = async (x, y) => { await aimAt(x, y); p.hold('k'); await p.wait(8); await aimAt(x, y); p.hold(); await p.wait(2); };
  const FAR = { face: 1 };
  const kill = (letter) => async () => {
    await enter(room({ 8: 'P', 14: letter }, { 6: { 12: 'L' } }, [FAR]));
    await p.until(() => g().body.x - p.me().x < 84, () => p.hold('d'));
    p.hold();
    const sheet = film();
    await strike(g().body.x, g().body.y - 35);
    await p.wait(10);
    return [g().state === 'dead' && seen.kill === 1, sheet];
  };
  const drills = {
    correr: async () => {
      await enter(room({ 3: 'P' }));
      p.hold('d');
      await p.wait(20);
      const [x, t] = [p.me().x, w().stats.tick];
      const sheet = film(6, 5);
      await p.wait(40);
      const speed = ((p.me().x - x) / (w().stats.tick - t)) * 60;
      return [speed > 320 && speed < 340, sheet, `${speed | 0} px/s`];
    },
    rolar: async () => {
      await enter(room({ 5: 'P' }));
      p.hold('d');
      await p.wait(10);
      const sheet = film(6, 4);
      await p.tap('Shift');
      return [w().player.rollLeft > 0 && w().player.invulnerable, sheet];
    },
    golpe_cima: async () => {
      await enter(room({ 8: 'P' }));
      const sheet = film(6, 3);
      await p.tap(' ', 6);
      await strike(p.me().x + 40, p.me().y - 220);
      return [seen.slash === 1, sheet];
    },
    vigia: kill('g'),
    bruto: kill('b'),
    atirador: kill('s'),
    escudo: async () => {
      await enter(room({ 8: 'P', 12: 'h' }, { 6: { 12: 'L' } }, [{ face: -1 }]));
      await p.until(() => g().body.x - p.me().x < 86, () => p.hold('d'));
      p.hold();
      const sheet = film();
      await strike(g().body.x, g().body.y - 35);
      await p.wait(8);
      return [seen.blocked === 1 && g().state !== 'dead', sheet];
    },
    escudo_costas: async () => {
      await enter(room({ 8: 'P', 14: 'h' }, { 6: { 12: 'L' } }, [FAR]));
      await p.until(() => g().body.x - p.me().x < 84, () => p.hold('d', 's'));
      p.hold();
      const sheet = film();
      await strike(g().body.x, g().body.y - 35);
      await p.wait(10);
      return [g().state === 'dead', sheet];
    },
    rebater: async () => {
      await enter(room({ 6: 'P', 15: 's' }, { 6: { 7: 'L' } }, [{ face: -1 }]));
      await aimAt(g().body.x, g().body.y - 40);
      await p.until(() => w().bullets.length > 0 || w().status !== 'play');
      await p.until(() => w().bullets.some((b) => b.x - p.me().x < 150));
      const sheet = film(6, 5);
      await p.tap('j', 3);
      await p.wait(30);
      return [seen.deflect >= 1 && g().state === 'dead', sheet];
    },
    dardo: async () => {
      await enter(room({ 8: 'P' }, { 6: { 14: 'L' } }));
      const sheet = film(6, 5);
      await throwAt(w().lamps[0].x, w().lamps[0].y);
      await p.wait(25);
      return [w().lamps[0].broken && w().darts === 2, sheet];
    },
    bombinha: async () => {
      await enter(room({ 4: 'P', 21: 'g' }, {}, [FAR]));
      await p.tap('q');
      const before = g().body.x;
      const sheet = film(6, 9);
      await throwAt(p.me().x + 300, p.me().y - 220);
      await p.wait(110);
      return [seen.bomb === 1 && g().body.x < before - 20 && w().status === 'play', sheet, `bomb ${seen.bomb ?? 0} guard ${before | 0}>${g().body.x | 0} ${g().state}`];
    },
    esconder: async () => {
      await enter(room({ 8: 'H', 7: 'P', 16: 'g' }, {}, [{ from: 5, to: 16, face: -1 }]));
      await p.tap('e');
      const sheet = film(6, 30);
      await p.wait(200);
      return [w().hiddenIn === 0 && w().alarm === 0 && w().status === 'play', sheet];
    },
    carregar: async () => {
      await enter(room({ 5: 'H', 8: 'P', 13: 'g' }, {}, [FAR]));
      await p.until(() => g().body.x - p.me().x < 84, () => p.hold('d'));
      p.hold();
      await strike(g().body.x, g().body.y - 35);
      await p.until(() => g().body.ground);
      await p.go(g().body.x);
      p.hold();
      await p.tap('e');
      const held = w().player.carrying === 0;
      const sheet = film(6, 14);
      await p.go(w().spots[0].x);
      p.hold();
      await p.tap('e');
      return [held && g().stowed && w().player.carrying < 0, sheet];
    },
    gancho: async () => {
      await enter(room({ 8: 'P' }, { 5: { 12: 'O' } }));
      const sheet = film(6, 5);
      await p.tap('e');
      // The body hops at the top and falls again, so what counts is the highest point.
      let top = p.me().y;
      await p.until(() => { top = Math.min(top, p.me().y); return top < 11 * 40; }, undefined, 90).catch(() => {});
      return [seen.hook === 1 && top < 11 * 40, sheet, `y ${top | 0}, hooks ${seen.hook}`];
    },
    foco: async () => {
      await enter(room({ 4: 'P' }));
      p.hold('d', 'f');
      await p.wait(12);
      const sheet = film(6, 6);
      const [t, at] = [w().stats.tick, performance.now()];
      await p.wait(30);
      const rate = (w().stats.tick - t) / ((performance.now() - at) * 0.06);
      return [rate > 0.15 && rate < 0.35, sheet, `${rate.toFixed(2)}x`];
    },
    porta: async () => {
      await enter(room({ 8: 'P', 11: 'D', 13: 'g' }, {}, [FAR]));
      await p.until(() => p.me().x > 10.2 * 40, () => p.hold('d'));
      p.hold();
      const sheet = film();
      await strike(p.me().x + 80, p.me().y - 35);
      await p.wait(12);
      return [seen.kick === 1 && g().state === 'dead', sheet];
    },
    laser: async () => {
      await enter(room({ 6: 'P', 10: 'Z' }, {}, [], { hazards: [{ on: 60, off: 0 }] }));
      await p.until(() => p.me().x > 340, () => p.hold('d'));
      const sheet = film(6, 5);
      await p.tap('Shift');
      await p.wait(26);
      return [w().status === 'play' && p.me().x > 420, sheet];
    },
    parede: async () => {
      const wall = Object.fromEntries([0, 1, 2, 3].map((h) => [h, { 11: '#', 12: '#', 13: '#' }]));
      await enter(room({ 8: 'P', 11: '#', 12: '#', 13: '#' }, wall));
      const sheet = film(6, 9);
      await p.climb(7 * 40);
      return [p.me().ground && p.me().y === 7 * 40, sheet];
    },
    morte: async () => {
      await enter(room({ 8: 'P', 13: 'g' }, { 6: { 10: 'L' } }, [{ face: -1 }]));
      const sheet = film(6, 22);
      await p.until(() => w().status === 'dead');
      await p.until(() => w().status === 'play');
      return [seen.death === 1 && w().stats.tick < 5, sheet];
    },
  };
  const names = Object.keys(drills).filter((n) => !only || only.includes(n));
  const board = document.createElement('canvas');
  [board.width, board.height] = [320 * 6, 180 * names.length];
  const ctx = board.getContext('2d');
  const results = [];
  for (const [row, name] of names.entries()) {
    try {
      const [ok, sheet, note = ''] = await drills[name]();
      results.push({ name, ok, note });
      ctx.drawImage(await sheet, 0, row * 180);
    } catch (e) { results.push({ name, ok: false, note: e.message.slice(0, 160) }); }
    ctx.font = '700 20px sans-serif';
    ctx.fillStyle = '#ffe07a';
    ctx.fillText(name, 8, row * 180 + 22);
  }
  scene.react = react;
  p.hold();
  scene.params = home;
  scene.start();
  return { results, board };
};
