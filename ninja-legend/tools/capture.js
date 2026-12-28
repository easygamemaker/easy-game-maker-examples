// Runs inside the page. Records the canvas every few frames into one sheet, to compare blows frame by frame.
window.__capture = ({ every = 3, count = 16, cols = 4, width = 480, crop = null, follow = false } = {}) => new Promise((done) => {
  const source = document.querySelector('canvas');
  const at = window.__app.scenes.current;
  const lit = at.children[0];
  const near = () => crop && { w: crop.w, h: crop.h, x: (at.world.player.body.x * lit.scaleX + lit.x) * 1.5 - crop.w * 0.4, y: (at.world.player.body.y * lit.scaleY + lit.y) * 1.5 - crop.h * 0.72 };
  let c = near() ?? { x: 0, y: 0, w: source.width, h: source.height };
  const height = Math.round((width * c.h) / c.w);
  const sheet = document.createElement('canvas');
  sheet.width = width * cols;
  sheet.height = height * Math.ceil(count / cols);
  const ctx = sheet.getContext('2d');
  let [frame, taken] = [0, 0];
  const tick = () => {
    if (frame++ % every === 0) {
      if (follow) c = near();
      ctx.drawImage(source, c.x, c.y, c.w, c.h, (taken % cols) * width, Math.floor(taken / cols) * height, width, height);
      taken++;
    }
    if (taken < count) requestAnimationFrame(tick);
    else done(sheet);
  };
  requestAnimationFrame(tick);
});
/** Points the mouse at a place of the room, in room pixels. */
window.__aim = (x, y) => {
  const c = window.__app.scenes.current.children[0];
  const canvas = document.querySelector('canvas');
  const box = canvas.getBoundingClientRect();
  return { x: box.left + ((x * c.scaleX + c.x) / 1280) * box.width, y: box.top + ((y * c.scaleY + c.y) / 720) * box.height };
};
