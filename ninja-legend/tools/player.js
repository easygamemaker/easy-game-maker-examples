// Runs inside the page. Plays the duel with real key and mouse events, as a person would. `delay` is the reaction in frames.
window.__fight = ({ delay = 0, limit = 60000 } = {}) => new Promise((done) => {
  const scene = window.__app.scenes.current;
  const canvas = document.querySelector('canvas');
  const down = new Set();
  const key = (code, on) => {
    if (on === down.has(code)) return;
    if (on) down.add(code); else down.delete(code);
    canvas.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true, cancelable: true }));
  };
  const point = (x, y) => {
    const c = scene.children[0];
    const r = canvas.getBoundingClientRect();
    return { clientX: r.left + ((x * c.scaleX + c.x) / 1280) * r.width, clientY: r.top + ((y * c.scaleY + c.y) / 720) * r.height, button: 0, bubbles: true };
  };
  const log = [];
  const times = [];
  const past = [];
  const on = scene.react.bind(scene);
  scene.react = (e) => { on(e); if (['wound', 'parry', 'blocked', 'draw', 'deflect', 'kill', 'appear', 'death'].includes(e.kind)) log.push(`${scene.world.stats.tick}:${e.kind}:${scene.world.boss.move}`); };
  const began = performance.now();
  let [frame, last, wait] = [0, began, 0];
  const tick = (now) => {
    times.push(now - last);
    last = now;
    const w = scene.world;
    const g = w.guards[0];
    const over = w.status !== 'play' || now - began > limit;
    if (over) {
      for (const code of [...down]) key(code, false);
      canvas.dispatchEvent(new MouseEvent('mouseup', point(0, 0)));
      const sorted = [...times].sort((a, b) => a - b);
      done({ status: w.status, seconds: Math.round((now - began) / 100) / 10, lives: w.boss.lives, fps: Math.round(1000 / (times.reduce((a, b) => a + b) / times.length)), p99: Math.round(sorted[Math.floor(sorted.length * 0.99)]), log });
      return;
    }
    const p = w.player.body;
    const gap = Math.abs(g.body.x - p.x);
    const dir = g.body.x > p.x ? 1 : -1;
    const near = w.bullets.some((b) => !b.mine && Math.hypot(b.x - p.x, b.y - p.y + 40) < 95 + delay * 15);
    past.push({ dash: w.boss.dash > 0, near, open: g.recover > 0, free: g.state !== 'alert' });
    const seen = past[Math.max(0, past.length - 1 - delay)];
    let [move, cut] = [0, false];
    if (g.state === 'dead' || w.boss.away > 0) { /* waits */ }
    else if (seen.near) cut = true;
    else if (seen.dash) cut = gap < 125;
    else if (seen.open || seen.free) { if (gap < 85) cut = true; else move = dir; }
    else if (gap > 300) move = dir;
    key('KeyD', move > 0);
    key('KeyA', move < 0);
    canvas.dispatchEvent(new PointerEvent('pointermove', { ...point(g.body.x, g.body.y - 40), pointerType: 'mouse' }));
    canvas.dispatchEvent(new MouseEvent('mousemove', point(g.body.x, g.body.y - 40)));
    if (cut && wait <= 0) { canvas.dispatchEvent(new MouseEvent('mousedown', point(g.body.x, g.body.y - 40))); wait = 6; }
    else if (wait === 4) canvas.dispatchEvent(new MouseEvent('mouseup', point(g.body.x, g.body.y - 40)));
    wait--;
    frame++;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
