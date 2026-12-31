// Um símbolo original por clube (as seleções usam a bandeira do país, em bandeiras.mjs): paisagem, bicho, planta ou ofício do lugar, nunca o que o escudo ou a mascote oficial usa.
// id | cores | desenho
const TEXTO = `
brasil-bhc|royal blue and white|a faceted gemstone above a mountain ridge
brasil-rtr|dark crimson, green and white|a cable car gliding between two rounded hills
brasil-spt|white, red and black|a modern cable-stayed bridge with an X-shaped mast
brasil-spa|white and black|a city skyline with one tall antenna tower
brasil-bha|black and white|a front view of a steam locomotive
brasil-pat|sky blue, black and white|a tall power station chimney beside a lake with a half sun
brasil-saa|white and black|a harbor crane lifting a cargo container over water
brasil-ran|black and white|a frigatebird with wide open wings over a bay
brasil-mir|yellow and green|a single large sunflower
brasil-bra|white and red|tall pine trees and a winding road
brasil-crn|red and black|a glass greenhouse palace with an arched roof
brasil-cuv|white and green|one araucaria pine tree with its umbrella-shaped top
brasil-srn|red and black|a tall hand drum with a woven rope pattern
brasil-cax|green and white|a bunch of grapes with two vine leaves
brasil-nov|yellow and black|a walking armadillo
brasil-goi|red and white|a giant anteater with a bushy tail
europa-par|navy blue, red and white|a hot-air balloon
europa-mun|red and white|an alpine peak with a hanging gondola
europa-bar|dark crimson and royal blue|a sea turtle made of mosaic tiles
europa-liv|red and cream|the bow of an ocean steamship seen from the front
europa-mac|sky blue, white and navy|a cotton plant with three open bolls
europa-mar|red, black and white|a large gear wheel with two factory chimneys inside
europa-mil|blue and black|a vintage city tram seen from the front
europa-mav|red, white and blue|a hoopoe bird with its crest raised
europa-dor|yellow and black|a coal mine headframe tower with its wheel
europa-nap|sky blue and white|a volcano with a curl of smoke above the sea
europa-bir|claret and light blue|a blacksmith anvil with sparks
europa-lis|green and white|two sardines swimming in opposite directions
europa-lei|white and red|a round linden tree with heart-shaped leaves
europa-por|blue and white|a double-deck iron arch bridge over a river
europa-rom|dark red and orange-yellow|an umbrella pine beside a broken marble column
europa-stu|white, red and charcoal|a slender television tower above rows of vineyards
europa-ein|red and white|a glowing light bulb
europa-vil|yellow and blue|an orange tree with round fruits
europa-isv|dark red and orange-yellow|an elegant pointed tulip
europa-sev|green and white|the head of a horse with a braided mane
europa-lil|red, navy and white|a tall belfry with a big bell
europa-isa|navy blue, yellow and white|a seagull flying over a ferry boat
europa-rot|red, white and black|a ship propeller with four blades
europa-bru|blue and black|a swan on a canal in front of stepped gable houses
europa-com|blue and white|a small seaplane landing on a mountain lake
europa-len|red and yellow|a poppy flower with a bud
europa-pra|red and white|a gothic bridge tower with a steep roof
europa-don|orange and black|a rose in full bloom
europa-bod|yellow and black|a puffin standing on a rock
europa-ate|yellow and black|an ancient amphora with an olive branch
europa-sta|dark blue and white|a flat cliff high above a fjord
europa-lin|black and white|a heron standing among river reeds
europa-brt|light blue and white|a kingfisher diving into a river
europa-bak|blue and white|a seal resting on a round rock in the waves
reserva-spv|deep green and white|two coffee leaves and three round cherries, very simple and bold
reserva-bra|white and red|a single tall pine tree on a hill, very simple and bold`;
/** Contornos variados, para dois emblemas vizinhos não parecerem da mesma família. */
const FORMAS = ['a circular badge', 'a tall oval badge', 'a wide rounded hexagon badge', 'a square badge with softly rounded corners', 'an octagonal badge', 'a pentagon badge with soft corners', 'a tall arch-shaped badge', 'a diamond badge with soft corners', 'a round badge whose subject breaks out of the edge', 'a drop-shaped badge', 'a wide horizontal oval badge'];
const TODOS = TEXTO.trim().split('\n').map((l, i) => { const [id, cores, desenho] = l.split('|'); return [id, `${FORMAS[i % FORMAS.length]}, only in ${cores}: ${desenho}`]; });
/** Folhas de quatro, numeradas a partir de 3: a 1 e a 2 são a amostra. */
export const RESTO = Object.fromEntries(Array.from({ length: TODOS.length / 4 }, (_, k) => [k + 3, TODOS.slice(k * 4, k * 4 + 4)]));
