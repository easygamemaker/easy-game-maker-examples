import { Text, type Group } from 'easy-game-maker';
import { RES } from './screen';

/** The box of a text is taller than its letters: this puts the letters in the middle. */
const SINK = 0.25;

export interface Label { set(words: string): void; show(on: boolean): void; move(x: number, y: number): void }

/** Words with a dark copy under them, so they read over any picture. */
export function label(into: Group, x: number, y: number, fontSize: number, words = ''): Label {
  const [dark, light] = (['#3a1206', '#fff4d6'] as const).map((color, i) => {
    const t = new Text({ text: words, x, y: y + fontSize * (i ? SINK : SINK + 0.07), fontSize: fontSize * RES, color, align: 'center', fontWeight: '900', fontFamily: 'Trebuchet MS, Arial, sans-serif' });
    t.anchorX = 0.5; t.anchorY = 0.5;
    t.scaleX = t.scaleY = 1 / RES;
    into.add(t);
    return t;
  }) as [Text, Text];
  return {
    set: (next) => { if (light.text !== next) { dark.text = next; light.text = next; } },
    show: (on) => { dark.visible = light.visible = on; },
    move: (nx, ny) => { dark.x = light.x = nx; dark.y = ny + fontSize * (SINK + 0.07); light.y = ny + fontSize * SINK; },
  };
}
