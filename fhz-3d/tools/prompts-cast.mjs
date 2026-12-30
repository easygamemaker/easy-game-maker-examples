// The other zombies, fruits and places. Each character stands on a colour that it does not wear, so it cuts out clean.
import { LOOK, SIDE_ZOMBIE, onKey } from './lib/look.mjs';

const zombie = (ref, key, who, pose) => ({
  refs: [`refs/${ref}.png`, 'raw/normal-lado.png'], key, aspect: '1:1',
  prompt: `Turn the cartoon zombie of the first picture into a 3D animated film character of the same film as the zombie of the second picture (same style, same kind of head, eyes and materials, but a different person). Keep who it is: ${who}. Funny and a bit creepy, not gory, no blood, no wounds. ${SIDE_ZOMBIE} Pose: ${pose}. Only one character. ${LOOK} ${onKey(key)}`,
});
const fruit = (ref, key, who) => ({
  refs: [`refs/${ref}.png`, 'raw/laranja-parada.png'], key, aspect: '1:1',
  prompt: `Turn the cartoon fruit at the left of the first picture into a 3D animated film character of the same film as the orange of the second picture (same style of eyes, thick black eyebrows and realistic materials). Keep who it is: ${who}. It is only a fruit with a face: NO arms, NO hands, NO legs, NO feet. Three quarter view looking to the RIGHT, the whole fruit centred with a wide margin. No motion lines. Only one fruit. ${LOOK} ${onKey(key)}`,
});
const PLACE = `Strict side view, long lens. The bottom of the picture is a flat, perfectly horizontal strip of ground that runs from edge to edge at one constant height, with a cut of dark earth and small stones under it. Nothing tall stands in front of the ground. No characters, no text, no letters, no signs. Soft depth of field in the distance and lower contrast behind the action. ${LOOK}`;
const place = (ref, what) => ({
  refs: [`refs/${ref}.png`, 'raw/lugar-italia.png'], aspect: '21:9', size: '2K',
  prompt: `Repaint the first picture, a background of a side scrolling 2D game, as a set of the same 3D animated film as the second picture (same rendering style, framing and height of the ground, but not its buildings). ${what} After a funny zombie apocalypse, still beautiful. ${PLACE}`,
});
const ground = (ref, what) => ({
  refs: [`raw/${ref}.png`, 'raw/solo-italia.png'], aspect: '21:9', size: '2K',
  prompt: `Make a ground strip for the place of the first picture, laid out exactly like the second picture: ${what} The band fills the lower 45 percent of the picture, seen strictly from the side, its top line flat and at one constant height, then a cut of dark earth with small stones. Same light and colours as the first picture. Everything above the band is one perfectly flat evenly lit magenta colour (#FF00FF), no gradient, no hills, no trees, no buildings. The left and right edges match so the strip can repeat. ${LOOK}`,
});

export const CAST = {
  pecas: {
    refs: ['raw/botoes.png'], aspect: '16:9', size: '2K',
    prompt: 'Three separate objects in one row with very wide equal gaps, all the same height, seen exactly from the front, in the same glossy 3D style as the picture. First: one round orange fruit slice button exactly like the ones of the picture, with a thick peel rim, but EMPTY, no symbol in the middle. Second: one chunky golden padlock, closed. Third: one big shiny black watermelon seed shaped like a drop lying horizontal, its tip to the left. Background: one perfectly flat, evenly lit magenta colour (#FF00FF), no gradient, no shadow on it. No text.',
  },
  'velho-lado': zombie('velho', 'green', 'a very skinny bald old man with grey black tufts of hair over the ears, thick black eyebrows, pale cream yellow skin, small round glasses with light blue lenses, a big nose, a long chin, few teeth, a bare bony chest, dark grey shorts, one pink fluffy slipper and one bare foot, leaning on a crooked wooden cane', 'middle of a tiny shaky step, the cane planted in front, very bent back'),
  'gordo-lado': zombie('gordo', 'green', 'a huge fat man with a round bare belly with a funny navel, pale purple lilac skin, black hair in a small ponytail and sideburns, a black open vest over a short cream t-shirt that is far too small, black trousers, black shoes, a dull hungry face with few teeth', 'middle of a heavy waddling step, the belly in front, short arms hanging at the sides'),
  'kid-lado': zombie('kid', 'green', 'a skinny boy with a big head, messy blond hair, pale grey blue skin, big dark round eyes, a goofy smile with one tooth, a small red and white striped popcorn box stuck on the head like a hat, a purple t-shirt, mustard yellow trousers, very big black and white sneakers', 'middle of a bouncy shuffling step, arms hanging loose'),
  'mulher-lado': zombie('mulher', 'blue', 'a slim young woman with long messy brown hair with a big fringe, yellow green skin, big dark round eyes, open mouth with crooked teeth, an elegant torn red office jacket, dark grey trousers, flat black shoes, a pearl bracelet', 'middle of a slow dragging step, body bent far forward, both long arms hanging loose in front'),
  'fortao-lado': zombie('fortao', 'blue', 'a huge muscular hunchback man, bright red skin, very wide back and enormous arms, small head with short dark hair, big square jaw with lower teeth outside, dark green torn military vest, dark shorts, black boots, two toy short swords in sheaths tied on his back', 'middle of a heavy stomping step, the enormous arms hanging to the knees'),
  'melancia-parada': fruit('melancia', 'blue', 'a triangular slice of watermelon standing on its rind, juicy red pulp with black seeds, pale and dark green rind, cheeky furious face with big white eyes, mouth closed and full as if about to spit seeds'),
  'maca-parada': fruit('maca', 'blue', 'a round shiny red apple, a bit shy and worried but brave, big white eyes, thick black eyebrows raised in the middle, pink blush on the cheeks, small pressed mouth, short stem and one glossy green leaf'),
  'abacaxi-parada': fruit('abacaxy', 'magenta', 'an oval golden yellow pineapple with real diamond scales, a tall crown of green leaves like wild hair, a crazy furious face with big white eyes, thick black eyebrows and clenched white teeth'),
  'coco-parada': fruit('coco', 'magenta', 'a round brown coconut with real hairy fibre husk, a tuft of fibre on the head like hair and a small tuft like a goatee, tough angry face, big white eyes, thick black eyebrows, small mouth'),
  'melao-parada': fruit('melao', 'magenta', 'an oval bright yellow melon with grooves along the skin, very dramatic crying face, thick black eyebrows raised in the middle, big glossy teary eyes, wide open sobbing mouth, small blue tears'),
  'mamao-parada': fruit('mamao', 'magenta', 'a green papaya shaped like a pear with a narrow top, smooth skin turning a little yellow at the bottom, suspicious crooked face with big white eyes, thick black eyebrows and clenched white teeth at one side'),
  'lugar-rio': place('lugar-rio', 'Same composition and same places from left to right: Sugarloaf mountain with its rounded rock over the bay at the left, calm golden sea, a ruined city far away, tropical dark green hills at the right with the tall white statue with open arms on the top, overgrown with vines and a bit broken. Hot golden yellow sunset sky with soft clouds, palm trees.'),
  'solo-rio': ground('lugar-rio', 'a lawn of tropical grass with warm golden light, a few fallen palm leaves, small shells and patches of sand.'),
  'lugar-franca': place('lugar-franca', 'Same composition: rolling soft green hills with small round orange trees, and left of the middle the Eiffel tower, bent, with a big funny toy like white and red rocket stuck in its top. A ruined old city far away, big puffy peach coloured clouds, warm orange afternoon sky.'),
  'solo-franca': ground('lugar-franca', 'an old European cobblestone promenade with short grass growing between the stones and orange autumn leaves.'),
  'lugar-novayork': place('lugar-novayork', 'Same composition: night over a dark bay, a broken skyline of skyscrapers with a few warm windows still lit, left of the middle the green statue with the torch tilted on its island, a red glow of far fire at the left, dramatic deep blue and violet clouds, big moon light from the upper left so the scene stays easy to read.'),
  'solo-novayork': ground('lugar-novayork', 'cracked wet asphalt of a pier with tufts of blue grey grass in the cracks, small puddles that reflect cold moon light.'),
  'lugar-favela': place('lugar-favela', 'A small dirt football court in a colourful hillside neighbourhood of Rio: stacked brick houses painted in many colours, stairs, water tanks, wires, kites, banana trees, afternoon light. No written walls.'),
  'lugar-saofrancisco': place('lugar-saofrancisco', 'The deck of a big red suspension bridge with fog at pink sunset: broken railing, bent street lamps with warm light, the red tower and cables behind, the bay and hills far away.'),
};
