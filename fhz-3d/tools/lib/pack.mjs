/** Places boxes `{ w, h }` on shelves of square pages, tallest first. Returns copies with `page`, `x` and `y`. */
export function packPages(boxes, size, pad) {
  let [page, x, y, shelf] = [0, pad, pad, 0];
  const placed = [...boxes].sort((a, b) => b.h - a.h).map((box) => {
    if (box.w + pad * 2 > size || box.h + pad * 2 > size) throw new Error(`${box.name} is bigger than a page`);
    if (x + box.w + pad > size) { x = pad; y += shelf + pad; shelf = 0; }
    if (y + box.h + pad > size) { page += 1; x = pad; y = pad; shelf = 0; }
    const at = { ...box, page, x, y };
    x += box.w + pad;
    shelf = Math.max(shelf, box.h);
    return at;
  });
  const heights = Array.from({ length: page + 1 }, (_, n) => Math.max(...placed.filter((p) => p.page === n).map((p) => p.y + p.h)) + pad);
  return { placed, heights };
}
