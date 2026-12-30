import type { Vec } from '../sim/sling';
import { REST } from '../sim/tuning';

/** How far from its middle, in radii, the fruit is held by the band. */
const BEHIND = 0.75;
const UNDER = 0.55;

/** Where the band passes behind the fruit, or null when no fruit is on the slingshot. */
export function bandHold(fruit: { readonly state: string } | null | undefined, drag: Vec | null, r: number): Vec | null {
  if (fruit?.state !== 'sling') return null;
  if (!drag) return { x: REST.x - r * UNDER, y: REST.y + r * UNDER };
  const far = Math.hypot(drag.x, drag.y) || 1;
  return { x: REST.x + drag.x + (drag.x / far) * r * BEHIND, y: REST.y + drag.y + (drag.y / far) * r * BEHIND };
}
