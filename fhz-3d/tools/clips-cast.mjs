// The movements of the other zombies and fruits: a walk and a fall for each zombie, a power and a burst for each fruit.
import { ends } from './lib/film-words.mjs';

const walk = (from, key, height, gait, extra = {}) => ({ from, key, seconds: 5, height, x: 640, floor: 640, ...extra,
  prompt: `The zombie walks on the spot as if on an invisible treadmill, strict side view facing left, in the middle of the picture the whole time. ${gait} The legs clearly alternate: one foot is planted and slides back while the other lifts and steps forward, the knees bend, the hips drop on every step. One full cycle of two steps lasts about one second and repeats identically. ${ends(key)}` });
const fall = (from, key, height, hit, slime, rest, { she = false, ...extra } = {}) => ({ from, key, seconds: 6, height, x: 470, floor: 620, ...extra,
  prompt: `One continuous action in strict side view. At once the zombie is struck hard in the face by something invisible coming from the left. ${hit} ${she ? 'She lands on her' : 'He lands on his'} back with a heavy bounce and lies flat with the limbs loose, eyes rolling. Then, lying there, the whole body quickly goes soft like warm wax and melts: the head, the clothes, the shoes and the hair sink and lose their shape into a glossy ${slime} slime, thick bubbles swell and pop, and in the end only a flat shiny puddle of ${slime} slime with ${rest} stays on the ground, still. Funny, no blood. ${ends(key)}` });
const idle = (from, key, mood) => ({ from, key, seconds: 4, height: 400, x: 640, y: 360, loop: true,
  prompt: `The fruit stays at the same place and waits to be thrown: ${mood} It breathes with a soft squash and stretch and blinks once. It has no arms and no legs. It ends in exactly the same pose as it started, so the clip can loop. ${ends(key)}` });
const power = (from, key, act) => ({ from, key, seconds: 4, height: 300, x: 600, y: 360,
  prompt: `The fruit uses its special power in mid air, staying in the middle of the picture, with no arms and no legs. In the first half second it squashes like a spring, eyes shut tight. Then: ${act} It holds that last strong pose until the end, shaking with force. ${ends(key)}` });
const burst = (from, key, pieces, rest) => ({ from, key, seconds: 4, height: 280, x: 560, y: 330,
  prompt: `One continuous action. At once the fruit, flying to the right, smashes into an invisible wall at its right side: the face squashes completely flat against it, the eyes cross and go dizzy. A moment later the whole fruit bursts in a juicy explosion: ${pieces} fly out in every direction, then fall down with gravity, splash on an invisible ground at the lower part of the picture and slide into one glossy puddle, where the last pieces sink and dissolve. In the end only a small flat puddle with ${rest} on it stays, still. No blood, just fruit. ${ends(key)}` });

export const CAST_CLIPS = {
  'velho-andar': walk('velho-lado', 'green', 480, 'A very old shaky zombie walk with a perfect steady rhythm: tiny steps, the wooden cane lifts and taps the ground in front once per cycle, the bent back trembles, the head nods, the glasses bounce on the nose.'),
  'velho-morte': fall('velho-lado', 'green', 370, 'His glasses and his cane fly off, his cheeks ripple, his feet leave the ground and he is thrown backwards to the right in a tumble.', 'amber yellow', 'the small blue glasses and the pink slipper'),
  'gordo-andar': walk('gordo-lado', 'green', 520, 'A very heavy waddle with a perfect steady rhythm: the whole body rocks from side to side, the enormous belly bounces and wobbles like jelly one moment late, the short arms swing, the ponytail flicks.'),
  'gordo-morte': fall('gordo-lado', 'green', 390, 'The blow goes as a wave through all his fat, his feet leave the ground, he is thrown backwards to the right and rolls once like a ball.', 'purple', 'the black vest'),
  'kid-andar': walk('kid-lado', 'green', 460, 'A loose bouncy zombie shuffle with a perfect steady rhythm: the big sneakers flap on the ground, the big head wobbles, the arms dangle like noodles, the popcorn box on the head hops at every step.'),
  'kid-morte': fall('kid-lado', 'green', 350, 'The popcorn box flies off, popcorn rains in the air, his feet leave the ground and he spins backwards to the right in a somersault.', 'pale blue', 'the striped popcorn box and some popcorn'),
  'mulher-andar': walk('mulher-lado', 'blue', 500, 'A slow dragging zombie walk with a perfect steady rhythm: the body hangs far forward, the long arms swing like pendulums, the long brown hair sways late, one foot drags a little.'),
  'mulher-morte': fall('mulher-lado', 'blue', 370, 'The long hair whips around, the cheeks ripple, the feet leave the ground and she is thrown backwards to the right in a tumble, arms flailing.', 'yellow green', 'a tuft of brown hair and the pearl bracelet', { she: true }),
  'fortao-andar': walk('fortao-lado', 'blue', 500, 'A heavy powerful gorilla like stomp with a perfect steady rhythm: the enormous shoulders roll, the giant arms swing low, the whole body drops at every step, the two swords rattle on his back.', { flop: true }),
  'fortao-morte': fall('fortao-lado', 'blue', 390, 'His big jaw ripples, the two swords fly off, surprised he lifts from the ground and is thrown backwards to the right, crashing down with a big bounce.', 'orange', 'the green vest', { flop: true }),

  'melancia-parada': idle('melancia-parada', 'blue', 'it keeps the cheeks full of seeds, swishes them from one cheek to the other, glances down and back to the right.'),
  'melancia-poder': power('melancia-parada', 'blue', 'the cheeks swell enormously, it leans back, then snaps forward to the right and spits like a machine gun: the mouth is a wide open round shape, the whole slice kicks back with the recoil three times and shakes. No seeds are visible in the air.'),
  'melancia-estouro': burst('melancia-parada', 'blue', 'chunks of red pulp, black seeds, pieces of green rind and shiny drops of pink red juice', 'a piece of green rind'),
  'maca-parada': idle('maca-parada', 'blue', 'it is nervous, looks at the ground, swallows, then takes courage and looks to the right, the leaf trembles.'),
  'maca-poder': power('maca-parada', 'blue', 'the shy face turns into total courage, eyebrows down, teeth clenched, it stretches long like a bullet pointing to the lower right and spins around its own length like a drill, the leaf pressed back by the wind.'),
  'maca-estouro': burst('maca-parada', 'blue', 'white crunchy apple chunks with red skin, brown seeds, the leaf and shiny drops of clear golden juice', 'the green leaf'),
  'abacaxi-parada': idle('abacaxi-parada', 'magenta', 'it is crazy with energy, grinds the teeth, one eye twitches, the green crown shakes like wild hair.'),
  'abacaxi-poder': power('abacaxi-parada', 'magenta', 'it opens a mad grin, tips forward until it lies horizontal with its base pointing right and spins extremely fast around itself like a drill, the green crown at the left opens in a wide spinning propeller with motion blur.'),
  'abacaxi-estouro': burst('abacaxi-parada', 'magenta', 'yellow pineapple rings and chunks, golden scales, long green leaves and shiny drops of yellow juice', 'two green leaves'),
  'coco-parada': idle('coco-parada', 'magenta', 'it is a tough guy, narrows the eyes, moves the jaw as if chewing, the tuft of fibre on the head sways.'),
  'coco-poder': power('coco-parada', 'magenta', 'it looks straight down with a wicked clenched smile, the whole coconut turns as heavy as iron, tenses and shakes, stretched downwards like a falling bomb, the hairs on the head pressed up by the wind from below.'),
  'coco-estouro': burst('coco-parada', 'magenta', 'pieces of brown shell with thick white coconut flesh, brown fibres and big splashes of white coconut milk', 'one half shell'),
  'melao-parada': idle('melao-parada', 'magenta', 'it cries dramatically, the lower lip trembles, big tears run down, it sniffs and looks to the right with hope.'),
  'melao-poder': power('melao-parada', 'magenta', 'it stops in the air as if it had pulled a brake, the eyes open huge, it looks straight down in panic, then falls stretched vertically with the mouth wide open screaming, tears flying upwards.'),
  'melao-estouro': burst('melao-parada', 'magenta', 'pieces of yellow rind with pale green melon flesh, small beige seeds and shiny drops of pale yellow juice', 'a piece of yellow rind'),
  'mamao-parada': idle('mamao-parada', 'magenta', 'it is suspicious, looks left, looks right with narrow eyes, grinds the teeth at one side.'),
  'mamao-poder': power('mamao-parada', 'magenta', 'it swells like a balloon about to explode, round and tight, the cheeks full, the eyes bulging, the skin shining, shaking faster and faster.'),
  'mamao-estouro': burst('mamao-parada', 'magenta', 'chunks of orange papaya flesh, many small round black seeds, pieces of green skin and shiny drops of orange juice', 'a piece of green skin and some black seeds'),
};
