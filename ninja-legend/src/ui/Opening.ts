// Hot path: mutates in place for per-frame speed.
import { Group } from 'easy-game-maker';
import { label } from './label';

const LEFT = 64;
/** Seconds until the name leaves, and how long it takes to come and to go. */
const TIME = { stay: 3.4, fade: 0.5 } as const;

/** The name of the stage and of the room, for a moment, when one enters. */
export class Opening extends Group {
  private readonly stage = label('', LEFT, 580, 20, '#e8495f');
  private readonly room = label('', LEFT, 626, 38, '#ffffff');
  private age: number = TIME.stay;

  constructor() {
    super();
    this.add(this.stage, this.room);
    this.visible = false;
  }

  show(stage: string, room: string): void {
    this.stage.text = stage;
    this.room.text = room;
    this.age = 0;
  }

  update(dt: number, allowed: boolean): void {
    this.age += dt;
    this.visible = allowed && this.age < TIME.stay;
    this.alpha = Math.min(1, this.age / TIME.fade, Math.max(0, (TIME.stay - this.age) / TIME.fade));
  }
}
