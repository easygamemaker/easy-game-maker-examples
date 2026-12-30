// What every image is asked to be. `refs` are files of art-src: the drawing of the 2013 game first, then approved art.
import { CAST } from './prompts-cast.mjs';
import { TRAILER } from './prompts-trailer.mjs';
import { FINAL } from './prompts-final.mjs';
import { FILM, LOOK, SIDE_ZOMBIE, onKey } from './lib/look.mjs';

export const IMAGES = {
  ...CAST,
  ...TRAILER,
  ...FINAL,
  'normal-lado': {
    refs: ['refs/normal.png'], key: 'magenta', aspect: '1:1',
    prompt: `Turn the cartoon zombie of the picture into a 3D animated film character. Keep who he is: a skinny hunched young man with a huge head, spiky dark blue black hair, thick black eyebrows, yellow green skin, big dark round eyes with small white glints, missing teeth with a red tongue hanging out, red scratches on the arm, a torn light grey t-shirt, blue jeans with a tear at the knee, one sneaker black and white. Funny and a bit creepy, not gory. ${SIDE_ZOMBIE} Pose: middle of a slow shuffling step, one leg in front of the other, long arms hanging forward. Only one character. ${LOOK} ${onKey('magenta')}`,
  },
  'laranja-parada': {
    refs: ['refs/laranja.png'], key: 'magenta', aspect: '1:1',
    prompt: `Turn the cartoon orange of the picture into a 3D animated film character. Keep who it is: a round angry orange with no arms and no legs, thick black furious eyebrows, big white eyes, a crease between the brows, a small determined mouth, a short stem and one glossy green leaf leaning back. Real orange peel with tiny pores and a soft sheen. Three quarter view looking to the RIGHT, the whole fruit centred with a wide margin. Only one fruit. ${LOOK} ${onKey('magenta')}`,
  },
  estilingue: {
    refs: ['refs/estilingue.png'], key: 'magenta', aspect: '1:1',
    prompt: `Turn the cartoon slingshot of the picture (left half) into a prop of a 3D animated film. Keep what it is: a big Y shaped slingshot built from a patched old metal pipe, two arms bandaged with red rubber at the tips, a round yellow smiley badge on the foot, planted in a small mound of earth with a little grass. Redesign it with more charm: dents, rivets, a wood wedge, knotted rope. Strict side view like in a 2D game: the near arm leans to the left and the far arm to the right, so there is a clear gap between them where a fruit will sit. NO elastic band between the arms and no fruit. The whole object centred with a margin. ${LOOK} ${onKey('magenta')}`,
  },
  'estilingue-limpo': {
    refs: ['raw/estilingue.png'], aspect: '1:1',
    prompt: `Same picture, same object, same framing, same light and the same flat magenta background. Only one change: remove completely the red elastic band and pouch that hang behind and between the two arms, so the space between the arms shows only the flat magenta background. The red bandages tied around each arm stay.`,
  },
  'lugar-italia': {
    refs: ['refs/lugar-italia.png'], aspect: '21:9', size: '2K',
    prompt: `Repaint this background of a side scrolling 2D game as a set of a 3D animated film. Same composition and same places from left to right: the broken Colosseum small on a hill at the left, tall cypress trees, the leaning tower of Pisa with a bite out of its side a little right of the middle, green hills, ruined city far away in golden haze, stormy grey sky with a warm opening of light. After a funny zombie apocalypse, still beautiful. Strict side view, long lens. The bottom of the picture is a flat, perfectly horizontal strip of grass that runs from edge to edge at one constant height, with a cut of dark earth and small round stones under it. Nothing tall stands in front of the grass. No characters, no text. Soft depth of field in the distance and lower contrast behind the action. ${LOOK}`,
  },
  'solo-italia': {
    refs: ['raw/lugar-italia.png'], aspect: '21:9', size: '2K',
    prompt: `Keep only the front strip of this picture: the horizontal band of grass and the cut of dark earth with round stones under it, from edge to edge, same style, same light, same colours. The band fills the lower 45 percent of the picture: a dense lawn seen strictly from the side whose top line is flat and at one constant height, with short irregular grass blades and a few small daisies, then the earth. Everything above the grass blades is one perfectly flat evenly lit magenta colour (#FF00FF), no gradient, no hills, no trees, no buildings. The left and right edges match so the strip can repeat. ${LOOK}`,
  },
  'trailer-tv': {
    aspect: '16:9', size: '2K',
    prompt: `A breaking news studio seen on the screen of an old television in a cosy living room at evening: the television fills most of the frame, its glowing screen shows a cheerful elegant news presenter woman with short black curly hair and a teal suit at a curved desk, holding up between two fingers one tiny glass vial that shines with a pure golden green light. Behind her a big studio screen shows a simple picture of a heart and a shield. In the dark foreground, out of focus, the backs of a family of three on the sofa lit by the television, leaning forward in hope. ${FILM} ${LOOK}`,
  },
  'trailer-soco': {
    refs: ['refs/trailer-34.2.png', 'raw/normal-lado.png', 'raw/laranja-parada.png'], aspect: '16:9', size: '2K',
    prompt: `Remake the moment of the first picture as a frame of a 3D animated film: an extreme close-up of the flying orange smashing into the cheek of the zombie. The zombie is exactly the character of the second picture and the orange is exactly the character of the third picture. The orange comes from the left and is buried in the cheek with a furious face; the zombie's face is pushed to the right and deformed like rubber, one eye squeezed shut, the mouth twisted, spit drops in the air, one tooth flying off at the upper left, the spiky hair thrown to the right. Background: a dark alley at night lost in blur with a strong red and orange burst of light behind the impact. Funny slapstick, no blood. ${FILM} ${LOOK}`,
  },
  logo: {
    refs: ['refs/logo.png'], key: 'magenta', aspect: '4:3',
    prompt: `Turn this game logo into chunky 3D letters of an animated film title. Same words, same spelling, same layout and same colours: "FRUITS" on an arch at the top in white glossy puffy letters with thick orange peel sides and two green leaves with a stem on top; "HATE!" small in the middle in white on a dark red comic burst with a yellow edge; "ZOMBIES" at the bottom in green slimy letters that drip. Real depth, bevels, soft highlights, juicy materials. Centred with a wide margin, nothing else in the picture. Background: one perfectly flat, evenly lit magenta colour (#FF00FF), no gradient, no shadow on it. No other text.`,
  },
  'capa-pernas': {
    refs: ['refs/capa.png', 'raw/normal-lado.png', 'raw/laranja-parada.png', 'refs/melancia.png', 'refs/maca.png', 'refs/abacaxy.png'], aspect: '16:9', size: '2K',
    prompt: `The title picture of a 3D animated film, inspired by the composition of the first picture but without any words. A heroic team of angry fruits charges from the left towards the camera: the orange (third picture) in front, the triangular watermelon slice (fourth), the red apple (fifth) and the pineapple (sixth) behind it, juice drops flying. The fruits have NO arms and NO legs: they fly. From the lower right corner the zombie (second picture) and three funny zombie friends in the haze stretch their arms towards them. Ruined world landmarks far away at sunset, golden and green rays of light bursting from the centre. IMPORTANT: the upper middle of the picture is only bright glowing sky and rays, empty, because the title goes there. ${LOOK} ${FILM}`,
  },
  'vitoria-pernas': {
    refs: ['raw/lugar-italia.png', 'raw/laranja-parada.png', 'refs/melancia.png', 'refs/maca.png', 'raw/normal-lado.png'], aspect: '16:9', size: '2K',
    prompt: `The victory picture of a 3D animated film. The fruits celebrate on the grass in the lower half: the orange (second picture) now laughing proudly in the middle, jumping, the triangular watermelon slice (third) and the red apple (fourth) cheering at its sides, confetti of leaves and juice drops in the air. IMPORTANT: the fruits have NO arms, NO hands, NO legs and NO feet, exactly like in their pictures: they are only a fruit with a face, and they celebrate by bouncing in the air at different heights with their shadows on the grass, keeping their thick black eyebrows. Behind them the zombie (fifth picture) runs away scared, small, far to the right. The hills and leaning tower of the first picture under a bright clear morning sky, warm sunlight. The upper half is calm open sky, empty. ${LOOK} ${FILM}`,
  },
  'fim-derrota': {
    refs: ['raw/estilingue.png', 'raw/normal-lado.png', 'raw/laranja-parada.png', 'raw/lugar-italia.png'], aspect: '16:9', size: '2K',
    prompt: `The defeat picture of a 3D animated film, funny and not scary. In the lower half, the slingshot of the first picture lies broken on the grass and three goofy zombies like the one of the second picture dance and celebrate around it with tongues out. In the lower left corner the orange of the third picture hides behind a bush, worried and planning its revenge. Same Italian hills and leaning tower as the fourth picture at dusk, purple and green moody sky with one ray of hope. The upper half is calm sky, empty. ${LOOK} ${FILM}`,
  },
  letreiros: {
    refs: ['raw/logo.png'], aspect: '1:1', size: '2K',
    prompt: `Six separate words, one per line, stacked in one column with a wide empty gap between the lines, each centred, all with the same height, made of the same chunky glossy 3D cartoon letters as the word FRUITS of the picture: white face, thick orange sides. Exact spelling, in Portuguese, in capitals, in this order: "PRONTO?" then "JÁ!" then "MUITO BEM!" then "ARRASOU!" then "PERFEITO!" then "ELES VENCERAM!". No leaves, no burst, no other object. Background: one perfectly flat, evenly lit magenta colour (#FF00FF), no gradient, no shadow on it.`,
  },
  botoes: {
    refs: ['raw/logo.png'], aspect: '4:3', size: '2K',
    prompt: `A sheet of game buttons of a 3D animated film, in a strict grid of 4 columns and 2 rows with wide equal gaps, every button the same size, seen exactly from the front. Each is a round glossy orange fruit slice button with a thick peel rim and one white puffy 3D symbol in the middle. First row: a play triangle pointing right; a circular arrow for restart; a double arrow pointing right for next; a house. Second row: two vertical bars for pause; a loudspeaker with waves; a loudspeaker crossed out; a big golden five point star alone without a button. Background: one perfectly flat, evenly lit magenta colour (#FF00FF), no gradient, no shadow on it. No text.`,
  },
  'capa-inicio': {
    refs: ['raw/capa-pernas.png'], aspect: '16:9', size: '2K',
    prompt: 'Same picture, same framing, same light, same characters and faces. Only one change: erase every arm, hand, leg and foot of the four fruits (orange, watermelon slice, apple, pineapple). Each fruit becomes only a fruit with a face, flying through the air with a short trail of juice drops behind it, and the background shows where the limbs were. The zombies keep their arms and legs.',
  },
  'fim-vitoria': {
    refs: ['raw/vitoria-pernas.png'], aspect: '16:9', size: '2K',
    prompt: 'Same picture, same framing, same light, same characters and faces. Only one change: erase the legs and feet of the three fruits (watermelon slice, orange, apple). Each fruit becomes only a fruit with a face, bouncing in the air above its shadow, and the background shows where the legs were. The zombie keeps his arms and legs.',
  },
  largada: {
    aspect: '1:1', size: '2K',
    prompt: `A picture with exactly two short texts. In the upper half, centred: "PRONTO?". In the lower half, centred: "JÁ!" with a complete acute accent over the A. A very wide empty gap between them. Both made of chunky glossy 3D cartoon letters of an animated film title: rounded bold italic capitals, clean white glossy face, thick orange sides with a soft bevel, seen from the front. No other words, no leaves, no other object. Background: one perfectly flat, evenly lit magenta colour (#FF00FF), no gradient, no shadow on it.`,
  },
};
