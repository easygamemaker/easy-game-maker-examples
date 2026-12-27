import { unpackInput } from './input';
import { createWorld, stepWorld, type RoomDef, type World } from './world';

/** Plays recorded inputs from the start of a room. `each` runs after every tick. */
export function replay(room: RoomDef, inputs: readonly number[], each?: (w: World) => void): World {
  const w = createWorld(room);
  for (const packed of inputs) {
    stepWorld(w, unpackInput(packed));
    each?.(w);
  }
  return w;
}
