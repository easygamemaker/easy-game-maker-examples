// Plays the first room inside the page with keyboard and mouse events, like a person would. Loaded by hand or by a test.
window.__pilot = (() => {
  const canvas = document.querySelector('canvas');
  const held = new Set();
  const code = (k) => ({ ' ': 'Space', Shift: 'ShiftLeft', Control: 'ControlLeft' })[k] ?? `Key${k.toUpperCase()}`;
  const send = (type, k) => window.dispatchEvent(new KeyboardEvent(type, { key: k, code: code(k), bubbles: true }));
  const world = () => window.__app.scenes.current.world;
  const me = () => world().player.body;
  const frame = () => new Promise(requestAnimationFrame);
  const log = [];
  const hold = (...keys) => {
    for (const k of [...held]) if (!keys.includes(k)) { held.delete(k); send('keyup', k); }
    for (const k of keys) if (!held.has(k)) { held.add(k); send('keydown', k); }
  };
  const mouse = (type, x, y, button = 0) => {
    const at = window.__aim(x, y);
    const init = { clientX: at.x, clientY: at.y, button, buttons: type.endsWith('up') ? 0 : 1, bubbles: true, pointerId: 1, isPrimary: true };
    if (type === 'move') return canvas.dispatchEvent(new PointerEvent('pointermove', init)) && canvas.dispatchEvent(new MouseEvent('mousemove', init));
    canvas.dispatchEvent(new PointerEvent(`pointer${type}`, init));
    return canvas.dispatchEvent(new MouseEvent(`mouse${type}`, init));
  };
  const until = async (test, act = () => {}, limit = 420) => {
    for (let i = 0; i < limit; i++) {
      if (test()) return true;
      act(i);
      await frame();
    }
    throw new Error(`pilot stuck at x=${me().x | 0} y=${me().y | 0}: ${test}`);
  };
  const wait = (n) => { let i = 0; return until(() => i++ >= n); };
  const tap = async (k, n = 4) => { hold(...held, k); await wait(n); hold(...[...held].filter((h) => h !== k)); };
  const click = async (x, y, button = 0) => { mouse('move', x, y); await frame(); mouse('down', x, y, button); await wait(3); mouse('up', x, y, button); };
  const go = (x, ...extra) => until(() => Math.abs(me().x - x) < 10 || world().status !== 'play', () => hold(x > me().x ? 'd' : 'a', ...extra));
  const alive = (i) => world().guards[i].state !== 'dead';
  /** Chases a guard and cuts it as soon as the blade reaches. */
  const cut = (i, ...extra) => until(() => !alive(i) || world().status !== 'play', (n) => {
    const g = world().guards[i].body;
    const dx = g.x - me().x;
    if (Math.abs(dx) > 88) return hold(dx > 0 ? 'd' : 'a', ...extra);
    hold(...extra);
    if (n % 8 === 0) click(g.x, g.y - 35);
  }, 900);
  /** Climbs a wall on the right by jumping off it again and again. */
  const climb = (top) => {
    let rest = 0;
    return until(() => me().y <= top + 2 && me().ground, () => {
      const p = world().player;
      const rising = p.body.vy < -40;
      if (held.has(' ') && rising) return;
      if (held.has(' ')) { rest = 3; return hold('d'); }
      if (rest-- > 0) return;
      hold('d', ...(p.body.ground || p.wall !== 0 ? [' '] : []));
    }, 500);
  };
  return { world, me, hold, mouse, until, wait, tap, click, go, cut, climb, alive, log, held };
})();

/** The blade: every guard on the way, over the column and out. */
window.__blade = async () => {
  const p = window.__pilot;
  const start = performance.now();
  try {
  await p.go(300);
  await p.tap('Shift');
  await p.cut(1);
  p.hold();
  await p.wait(40);
  await p.go(24 * 40 - 10);
  await p.climb(11 * 40);
  await p.cut(2);
  p.hold();
  await p.wait(40);
  await p.until(() => p.world().alarm === 0 || p.world().status !== 'play', () => {}, 900);
  await p.go(45.5 * 40);
  } catch (e) { p.log.push(e.message); }
  p.hold();
  const w = p.world();
  return { status: w.status, stats: w.stats, seconds: (performance.now() - start) / 1000, x: p.me().x, y: p.me().y, log: p.log };
};
