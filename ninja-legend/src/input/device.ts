/** What the player holds. The screen shows the commands of the last one used. */
export type Device = 'keyboard' | 'xbox' | 'playstation' | 'touch';

/** Sony pads tell their vendor or name in the id. Any other standard pad uses the letters of Xbox. */
export const padBrand = (id: string): 'playstation' | 'xbox' =>
  /054c|playstation|dualsense|dualshock/i.test(id) ? 'playstation' : 'xbox';

/** Best guess before the first press: a finger is the main pointer of phones and tablets. */
export const firstDevice = (): Device => (window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard');
