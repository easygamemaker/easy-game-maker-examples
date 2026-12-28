// Prompts of the generated art. Everything is original: no existing character, brand or place name.
const STYLE = [
  'Original 2D side-scrolling video game art, hand-inked graphic novel style:',
  'bold confident black brush outlines of varied weight, flat cel shading with two tones per colour,',
  'dry-brush ink texture in the shadows, very limited palette, strong readable silhouette.',
].join(' ');

const SHEET = [
  'Pure flat white background (#FFFFFF), no ground, no cast shadow, no gradient, no frame, no text, no letters, no watermark.',
  'Every pose is the full body, head to feet, strictly side view facing RIGHT, same scale, same outfit, wide empty white space between poses so they never touch.',
].join(' ');

export const AKEMI = [
  'Akemi, an adult woman in her late twenties, lean and athletic, the last apprentice of a ninja clan:',
  'short asymmetrical black hair with one long side lock, a charcoal cloth half mask over nose and mouth, sharp brown eyes,',
  'a long torn crimson scarf that trails behind her (her signature), a slate-blue wrapped sleeveless jacket with a high collar,',
  'off-white cloth wraps on the forearms and shins, dark indigo loose trousers tied at the calf, split-toe boots,',
  'a short straight sword with a crimson cord on the handle, scabbard at the lower back.',
].join(' ');

export const LOOKOUT = [
  'A night lookout, an adult man of a private security company, average build:',
  'long ochre raincoat with a dark collar, flat dark cap with a short brim, black gloves, grey trousers, heavy boots,',
  'a rectangular hand lantern held forward in one hand and a short baton on the belt, tired square face with stubble.',
].join(' ');

const BRUTE = [
  'A street brawler hired by the company, a huge adult man, very broad shoulders, thick arms, small shaved head:',
  'sleeveless dark olive leather vest over a rust-red shirt, taped fists, grey work trousers, steel-capped boots, a broken nose. No lantern, no hat.',
].join(' ');
const SHOOTER = [
  'A corporate gunman, a slim tall adult man: fitted plum-purple suit jacket with the collar up, black tie, black trousers and shoes,',
  'slicked back grey hair, round dark glasses, a long-barrelled old revolver. No lantern, no hat.',
].join(' ');
const SHIELD = [
  'A riot guard, a stocky adult man: dark teal padded armour, closed helmet with a narrow visor slit,',
  'a tall rectangular dented steel riot shield held in front with the left arm and a short heavy club in the right hand. No text on the shield.',
].join(' ');

const BOSS = [
  'The old master of a ninja clan who sold it to a corporation, a lean upright adult man in his sixties:',
  'long iron-grey hair tied in a high tail, short grey beard, a scar across one eyebrow, calm cruel face with no mask,',
  'a long black open haori coat with a crimson lining over a charcoal three-piece business suit, black split-toe boots,',
  'a very long slim katana with a crimson cord on the handle and a black scabbard at the hip. No lantern, no hat.',
].join(' ');

const ANIM = (rows, cols) => [
  `Animation sprite sheet, a strict grid of ${rows} rows by ${cols} columns, ${rows * cols} poses in total, read left to right and top to bottom.`,
  'One single character, the same person in every pose, identical outfit, identical proportions and EXACTLY the same scale in every cell. Every pose fits well inside its own cell and never touches a neighbour.',
].join(' ');
const SAME = 'Use the attached sheet as the reference of the character and of the ink style: same face, hair, outfit, colours, line weight.';
const NO_FX = 'Draw NO motion trail, NO slash arc, NO speed lines, NO dust, NO blood: only the body, clothes and weapon.';

const sheet = (refs, rows, cols, text) => ({
  aspect_ratio: rows === 1 ? '21:9' : '16:9', resolution: '2K', refs,
  prompt: `${STYLE} ${ANIM(rows, cols)} ${refs.length ? SAME : ''} ${text} ${NO_FX} ${SHEET}`,
});

/** The two sheets every enemy has. */
const enemy = (name, who, weapon) => ({
  [`${name}-walk`]: sheet(name === 'lookout' ? ['lookout'] : [], 2, 4,
    `${who} Poses 1 to 6 are one smooth looping walk cycle, side view: 1 right foot contact, 2 weight down, 3 passing, 4 left foot contact, 5 weight down, 6 passing. Pose 7: standing still on guard. Pose 8: suspicious, leaning forward, peering ahead.`),
  [`${name}-fight`]: sheet([name === 'lookout' ? 'lookout' : `${name}-walk`], 2, 4,
    `${who} Poses in order: 1 alarmed, recoiling with one hand up; 2 ${weapon[0]}; 3 ${weapon[1]}; 4 ${weapon[2]}; 5 hit from the front, body arched backwards, head thrown back, arms loose, feet leaving the ground; 6 thrown backwards through the air, almost horizontal; 7 crashing on the back, legs in the air; 8 lying still face up on the floor, limp.`),
});

/** One picture of the ending. The words of the story go over its lower part. */
const ending = (refs, text) => ({
  aspect_ratio: '16:9', resolution: '2K', refs,
  prompt: `${STYLE} Full screen story illustration of a video game. Use the attached pictures only as the reference of the characters, the place and the ink style: same faces, outfits and colours. ${text} Cinematic wide composition. The lower quarter is calm and dark with very low detail. No text, no letters, no numbers, no logos, no frame, no speech balloon, no blood.`,
});

/** The far picture of a stage. */
const backdrop = (text) => ({
  aspect_ratio: '21:9', resolution: '2K', refs: ['rooftops'],
  prompt: `${STYLE} Use the attached picture ONLY as the reference of the ink style and line weight, and draw a different place. Wide game background, no characters, no people. ${text} The lower third is calmer and darker so gameplay reads in front of it. Seen straight from the side, flat, no perspective floor, no frame, no text, no letters, no numbers, no logos: every sign is an abstract geometric shape.`,
});

/** Things of a stage. The order matters: tools/build-art.mjs names them by it. */
const things = (top, bottom, palette) => ({
  aspect_ratio: '16:9', resolution: '2K', refs: ['props'],
  prompt: `${STYLE} Use the attached sheet ONLY as the reference of the ink style and line weight, and draw different objects. Sheet of exactly eight separate game props, two rows of four, seen strictly from the side, flat orthographic view. Top row: ${top}. Bottom row: ${bottom}. Palette: ${palette}. Every lamp and screen is switched off, with no glow. Pure flat white background (#FFFFFF), no cast shadows, no text, no letters, no numbers, wide empty white space between the objects so they never touch.`,
});

export const JOBS = {
  'store-cover': {
    aspect_ratio: '4:3', resolution: '2K', refs: ['cover', 'akemi-cut'],
    prompt: `${STYLE} Cover illustration of a video game. Use the attached pictures only as the reference of the woman, the city and the ink style: same face, half mask, hair, outfit, scarf, sword and colours. She lunges towards the viewer's right across a wet tiled rooftop at night, low and fast, her short straight sword drawn and held in one hand in the middle of a cut, the long torn crimson scarf streaming behind her in two tails, a huge pale moon exactly behind her, rain, red paper lanterns, dark teal city with a few lit windows. She is whole, large and exactly in the centre of the picture, between the middle and the lower part. The upper third is only calm dark sky, empty, for a title. Nothing important near the left and right edges. One sword only, correct hands. No text, no letters, no logo, no blood, no frame.`,
  },
  'store-icon': {
    aspect_ratio: '1:1', resolution: '1K', refs: ['cover'],
    prompt: `${STYLE} App icon of a video game. Use the attached picture only as the reference of the woman and the ink style: same face, half mask, hair, scarf and colours. Close portrait of her head and shoulders in three quarter view facing right, sharp brown eyes looking at the viewer, crimson scarf wrapped high on the neck with one torn tail flying to the left, a big pale moon filling the background behind her head, dark teal night. Very simple, strong contrast, readable when tiny. Full bleed square picture, no rounded corners, no border, no text, no letters.`,
  },
  market: backdrop('A covered night street market in a dense Japanese-Brazilian neighbourhood of a near-future South American metropolis, closed for the night: rows of stalls with striped awnings, hanging cloth banners, stacked baskets and steaming pots far away, strings of round red paper lanterns, old two-storey shop fronts with wooden shutters, a big wooden gate in the distance, wet haze. Palette: deep plum and indigo, accents of crimson, amber and a little jade green.'),
  subway: backdrop('Inside an old underground metro station at night: a long tiled wall with a wide band of colour, arched vaults, round columns, a stopped silver train with dark windows, a black tunnel mouth, hanging cables and pipes, cold fluorescent tubes far away. Palette: dark petrol green and slate, accents of cold white and signal yellow.'),
  tower: backdrop('Inside a high floor of a cold corporate tower at night: huge floor-to-ceiling windows between thin steel columns, the rainy city far below with small lit windows and teal fog, dark meeting rooms behind glass, one long low sculpture made of simple shapes, polished dark stone. Palette: near-black navy and steel blue, accents of crimson and pale cyan.'),
  summit: backdrop('The open top of the tallest corporate tower of the city during a storm, just before dawn: a wide empty sky with huge torn storm clouds, a thin pale crimson line of first light at the horizon, far below a sea of small lit buildings and fog, at the sides dark steel masts, a radio antenna and the edge of a landing pad with plain unlit lamps, long torn banners with one plain circle blowing in the wind. Palette: near-black indigo and cold slate, accents of crimson and pale gold.'),
  'boss-arts': sheet(['boss-walk'], 2, 3,
    'Poses in order: 1 standing guard, katana held upright in front of the body with both hands, blocking; 2 one arm drawn far back behind the head holding three small throwing blades between the fingers; 3 the same arm fully extended forward just after throwing, hand empty; 4 seen from the BACK, standing calm and upright, hands joined behind the back, sword in the scabbard, looking away from the viewer; 5 crouched low with one hand making a sign in front of the face, coat swirling around him; 6 defeated, on both knees, head down, katana stuck in the floor as a support.'),
  'end-fall': ending(['akemi', 'boss-walk', 'summit'], 'The top of the tower after the duel, storm clouds opening. On the RIGHT the old master kneels with his head down, his broken katana on the wet floor beside him. On the LEFT Akemi stands with her back half turned to him, sheathing her short sword, her long torn crimson scarf blowing in the wind. Cold blue light with a thin crimson dawn behind them.'),
  'end-lantern': ending(['akemi', 'lantern'], 'Inside the small old wooden house of the clan, dark and empty. Akemi kneels in the centre, seen from the side, and lights one single plain round red paper lantern that hangs low in front of her. Its warm amber and crimson glow is the only light and shows her face, for the first time without the half mask, calm and tired. Dust, tatami floor, an open sliding door with blue night outside.'),
  'end-dawn': ending(['akemi', 'rooftops'], 'Dawn over the rooftops of the dense old neighbourhood after the rain. Akemi, small and seen from behind, sits on the ridge of a tiled roof in the RIGHT third, her long crimson scarf resting in a soft wind. Below, one after another, many round red paper lanterns are lit again over the streets. In the distance the corporate tower has all its lights off. Sky from deep indigo to warm pink and gold.'),
  'market-props': things(
    'a market stall counter with a red and cream striped awning and baskets of vegetables; a tall stack of woven baskets and wooden boxes covered by a cloth, big enough to hide a person; a wooden hand cart with sacks; a big steaming-pot stove on wheels',
    'a square panel of weathered wooden shop planks, flat, filling a perfect square; a long thin striped cloth awning edge, very wide and very low; a tall hanging cloth banner with one plain circle; two stacked clay jars', 'plum, wood brown, crimson, cream, jade'),
  'subway-props': things(
    'a drinks vending machine with a dark window; a tall double steel locker with one door ajar, big enough to hide a person; a long metal station bench; a turnstile gate',
    'a square panel of glazed wall tiles, flat, filling a perfect square; a long thin platform edge with a yellow safety strip, very wide and very low; a round tiled station column, tall; a red fire hose cabinet', 'petrol green, slate, cold white, signal yellow, a touch of crimson'),
  'tower-props': things(
    'a tall computer server rack with cables; a wide black office cabinet with one door ajar, big enough to hide a person; a low designer sofa; a big potted plant with long leaves',
    'a square panel of dark brushed steel wall plates with rivets, flat, filling a perfect square; a long thin polished stone floor edge with a steel trim, very wide and very low; a slim steel column, tall; an executive desk with a dark monitor', 'navy, steel blue, black, pale cyan, a touch of crimson'),
  'akemi-sprint': sheet(['akemi-one'], 2, 4,
    'The attached picture shows her in one running pose. Draw a complete 8-frame sprint cycle seen exactly from the side, running to the right, like an animation key sheet by a traditional animator. The LEGS MUST BE CLEARLY DIFFERENT in every frame: 1 contact, right leg stretched far forward with the heel touching, left leg stretched far back; 2 down, weight on the bent right leg, left foot lifted behind; 3 passing, standing on the right leg, left knee under the hips; 4 push off, right leg straight behind, left knee high in front, in the air; 5 contact, LEFT leg stretched far forward, right leg far back; 6 down, weight on the bent left leg; 7 passing, standing on the left leg, right knee under the hips; 8 push off, left leg straight behind, right knee high in front, in the air. Arms swing opposite to the legs. Torso always leaning forward, scarf always streaming back. Sword sheathed.'),
  'akemi-creep': sheet(['akemi-one'], 2, 4,
    'Draw a complete 8-frame stealth walk cycle seen exactly from the side, moving to the right, in a VERY LOW crouch: knees deeply bent, back almost horizontal, head low at the same height in every frame, never standing up. The LEGS MUST BE CLEARLY DIFFERENT in every frame: 1 right foot forward, left foot back; 2 weight moving onto the right foot; 3 left foot passing next to the right one; 4 left foot reaching forward; 5 left foot forward, right foot back; 6 weight moving onto the left foot; 7 right foot passing; 8 right foot reaching forward. One hand on the sword handle, the other hand low in front. Scarf hanging and trailing a little.'),
  'akemi-cut': sheet(['akemi'], 2, 4,
    'Sword attacks. Top row, one fast horizontal cut: 1 wind up, twisted back, blade behind the body; 2 blade starting forward, deep lunge; 3 full extension, blade straight ahead, body stretched low; 4 follow through, blade past the body and down. Bottom row: 5 rising cut, whole body stretched upward in a leap, blade pointing up; 6 diving cut in the air, blade pointing down, legs up; 7 recovering on one knee, blade low; 8 flicking the blade clean, standing.'),
  'akemi-air': sheet(['akemi'], 2, 4,
    'Movement poses: 1 jump take off, stretched upward; 2 rising, knees tucked; 3 top of the jump, floating, scarf up; 4 falling, arms wide, looking down; 5 landing in a deep crouch, one hand on the ground; 6 sliding down a wall that is NOT drawn, side view, both feet and one hand on the right side; 7 hanging from a rope pulled with one arm straight up; 8 throwing a dart with one arm extended forward.'),
  'akemi-low': sheet(['akemi'], 2, 4,
    'Top row, a looping stealth walk in a very low crouch, 4 poses: 1 left foot forward, 2 passing, 3 right foot forward, 4 passing. Bottom row, one forward roll: 5 diving forward, 6 curled in a ball upside down, 7 curled in a ball on the back, 8 coming out of the roll on one foot.'),
  'akemi-end': sheet(['akemi'], 2, 4,
    'Top row, breathing idle, standing alert with bent knees and one hand on the sword handle, 3 poses with very small differences in chest and scarf: 1, 2, 3; pose 4 crouching still. Bottom row, being defeated: 5 hit, body arched back; 6 falling backwards through the air; 7 hitting the floor; 8 lying still on the floor.'),
  ...enemy('lookout', LOOKOUT, ['raising the baton high behind the head', 'swinging the baton forward, full extension', 'baton down after the swing, off balance']),
  ...enemy('brute', BRUTE, ['pulling a huge fist far back', 'giant straight punch, full extension', 'off balance after the punch']),
  ...enemy('shooter', SHOOTER, ['aiming the revolver straight ahead with one arm', 'the revolver kicking up right after the shot', 'lowering the revolver']),
  ...enemy('shield', SHIELD, ['raising the club behind the shield', 'bashing forward with shield and club', 'shield lowered to the side, exposed']),
  ...enemy('boss', BOSS, ['deep low sword-drawing stance, one hand on the handle of the sheathed katana, body coiled like a spring', 'an enormous fast lunge forward, body very low, long katana fully extended straight ahead', 'stopped on one knee after the lunge, blade low, out of breath, head down, exposed']),
  'akemi-dash': {
    refs: ['akemi-one'], aspect_ratio: '1:1', resolution: '1K',
    prompt: `The same character as the reference (same face mask, hair, blue-grey sleeveless tunic, dark trousers, bandaged forearms and shins, torn red scarf, sheathed sword at the lower back), same clean ink outlines and flat cel colours. ONE single full-body drawing, exact side view facing RIGHT, in the middle of a very fast low sprint: torso leaning far forward almost horizontal, head low and looking ahead, both arms trailing straight back behind the body, long stride with one knee driven forward and the other leg stretched back, scarf streaming flat behind. The whole body is visible with wide empty margins, feet near the lower quarter. Pure flat white background (#FFFFFF), no floor, no shadow, no speed lines, no text.`,
  },
  slashes: {
    aspect_ratio: '16:9', resolution: '2K',
    prompt: `Sheet of six separate dark crimson ink splashes for a 2D action game, as if a brush full of ink was flicked fast to the RIGHT. Each one is made ONLY of many thin separate streaks and small droplets that fan out from one invisible point at its left edge and get wider and more broken to the right, a horizontal cone about three times wider than tall. NO round head, NO big blob, NO dark core, lots of white gaps between the streaks. Flat colour #A01022 with some #5E0914 strokes, crisp dry-brush edges. Three rows by two columns, all pointing exactly to the right, wide empty space between them. Pure flat white background (#FFFFFF), no shadow, no text.`,
  },
  splats: {
    aspect_ratio: '16:9', resolution: '2K',
    prompt: `Sheet of eight separate dark crimson ink splatters for a video game, brush and ink style, flat colour #8E0F1E with darker #4A0710 drops, crisp edges: top row four long directional sprays thrown to the RIGHT from a point on their left, with streaks and droplets; bottom row two round splashes and two thin wide puddles seen from the side. Pure flat white background (#FFFFFF), no shadow, no text, wide empty white space between them.`,
  },
  puffs: {
    aspect_ratio: '16:9', resolution: '2K',
    prompt: `Sheet of eight separate stylised dust clouds for a 2D video game, hand-inked comic style with bold black outline, pale blue-grey fill with one darker tone: top row, four stages of a small dust kick on the floor, from a small burst to breaking apart; bottom row, four stages of a round smoke puff, from dense to dissolving into small curls. Pure flat white background (#FFFFFF), no shadow, no text, wide empty white space between them.`,
  },
  akemi: {
    aspect_ratio: '16:9', resolution: '2K',
    prompt: `${STYLE} Character pose sheet of one single character. ${AKEMI}
Two rows of three poses, six poses in total. Top row: 1) standing alert, sword sheathed; 2) running fast, leaning forward, scarf streaming back; 3) wide horizontal sword slash, body stretched forward, sword arm fully extended.
Bottom row: 4) sneaking in a very low crouch; 5) sliding down a wall that is NOT drawn, one hand and one foot against it; 6) jumping, knees tucked. ${SHEET}`,
  },
  lookout: {
    aspect_ratio: '16:9', resolution: '2K',
    prompt: `${STYLE} Character pose sheet of one single character. ${LOOKOUT}
Two rows of three poses, six poses in total. Top row: 1) standing guard holding the lantern forward; 2) walking, mid stride, lantern forward; 3) suspicious, leaning forward and raising the lantern.
Bottom row: 4) shouting an alarm with one arm raised; 5) swinging the baton; 6) lying dead face up on the floor, lantern beside him, no blood. The lantern glass is plain pale yellow and does NOT emit any light rays or glow. ${SHEET}`,
  },
  rooftops: {
    aspect_ratio: '21:9', resolution: '2K',
    prompt: `${STYLE} Wide game background, no characters, no people. Rainy night over the rooftops of a dense Japanese-Brazilian neighbourhood in a near-future South American metropolis:
layers of old low buildings with tiled eaves, water tanks, antennas, tangled wires, strings of round red paper lanterns, tall towers with lit windows fading into teal fog, abstract neon signs made of simple geometric shapes with NO letters and NO characters.
Palette: deep indigo and teal, accents of crimson and warm amber. The lower third is calmer and darker so gameplay reads in front of it. Seen straight from the side, flat horizon, no perspective floor, no frame, no text.`,
  },
  lantern: {
    aspect_ratio: '1:1', resolution: '1K', refs: ['props'],
    prompt: `Draw only the round red paper lantern of this sheet, alone, in exactly the same ink style and colours, large and centred, with its black caps and wire hook. The paper is completely plain: remove the writing, no letters, no symbols, no pattern, only the horizontal ribs. Pure flat white background (#FFFFFF), no shadow.`,
  },
  props: {
    aspect_ratio: '16:9', resolution: '2K',
    prompt: `${STYLE} Sheet of separate game props for a rooftop level, seen strictly from the side, flat orthographic view:
Top row: a long horizontal concrete roof slab with a dark tiled eave on top; a brick wall column, tall and narrow; a wooden plank platform with rope, long and thin.
Bottom row: an industrial hanging lamp with a green metal shade; a large rusty water tank; a stack of fish crates covered with a tarp; a wooden sliding door; an air conditioning unit with a pipe; a round red paper lantern.
Palette: slate, indigo, rust, crimson, amber. The lamps are switched off. Pure flat white background (#FFFFFF), no cast shadows, no text, no letters, wide empty white space between the objects so they never touch.`,
  },
  cover: {
    aspect_ratio: '16:9', resolution: '2K', refs: ['akemi', 'rooftops'],
    prompt: `${STYLE} Title screen illustration of a video game, no text, no letters, no logo, no interface. Use the attached sheets only as the reference of the character and of the city: same outfit, colours and ink style.
${AKEMI}
She crouches on the edge of a tiled roof in the RIGHT third of the picture, seen in three-quarter view from slightly below, one hand on the roof, the other holding the short sword low behind her, looking down at the city. Her long torn crimson scarf streams to the LEFT in the wind across the picture.
Rainy night over a dense Japanese-Brazilian neighbourhood, round red paper lanterns glowing on wires, a huge pale moon behind her partly covered by clouds, tall towers dissolving into teal fog. Strong rim light on her silhouette.
The whole LEFT HALF is calm and dark, almost empty deep indigo sky and fog with very low detail, because the menu goes there. Palette: deep indigo and teal, accents of crimson and warm amber. No frame.`,
  },
  logo: {
    aspect_ratio: '16:9', resolution: '2K',
    prompt: `Video game title lettering, hand painted with a dry sumi ink brush, bold, sharp, energetic, slightly slanted. Exactly these words in exactly this layout, three lines, left aligned: first line small "SECRET OF THE", second line very large "LAST", third line very large "NINJA". The letters are solid black ink with dry-brush edges. One single thin crimson (#C8102E) sword slash crosses the big words diagonally. Nothing else: no other words, no characters, no icon, no border. Pure flat white background (#FFFFFF), no shadow, no gradient.`,
  },
  items: {
    aspect_ratio: '16:9', resolution: '2K',
    prompt: `${STYLE} Sheet of exactly three separate ninja tools for a 2D game, one row, large, wide empty white space between them: 1) a slim steel throwing dart, perfectly horizontal, the sharp point to the RIGHT, short crimson cord tassel at its back end; 2) a round black clay noise bomb the size of a fist, wrapped with a band of red paper, with a short curled fuse whose tip glows orange; 3) an old rolled paper scroll with dark wooden ends tied with a crimson ribbon, slightly tilted. Pure flat white background (#FFFFFF), no shadow, no text, no letters.`,
  },
};
