/** Places boxes `{ w, h }` on shelves of a fixed width, tallest first. Returns copies with `x` and `y`. */
export function packShelves(boxes, width, pad) {
  let [x, y, shelf] = [pad, pad, 0];
  const placed = [...boxes].sort((a, b) => b.h - a.h).map((box) => {
    if (box.w + pad * 2 > width) throw new Error(`${box.name} is wider than the atlas`);
    if (x + box.w + pad > width) {
      x = pad;
      y += shelf + pad;
      shelf = 0;
    }
    const at = { ...box, x, y };
    x += box.w + pad;
    shelf = Math.max(shelf, box.h);
    return at;
  });
  return { placed, height: y + shelf + pad };
}
