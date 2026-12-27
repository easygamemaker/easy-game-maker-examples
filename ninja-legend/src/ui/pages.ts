import type { Game } from '../game';
import { ACTION_NAMES, ACTIONS, buttonName, DEFAULT_BINDINGS, keyName, PAD_ACTIONS, rebindKey, rebindPad, type Action, type Bindings, type PadAction } from '../input/bindings';
import { withOption, type Options } from '../save';
import type { MenuItem } from './choices';

const NAMES: readonly (readonly [keyof Options, string])[] = [['music', 'Música'], ['effects', 'Efeitos'], ['shake', 'Tremor da tela'], ['flash', 'Clarões']];

function switchFullscreen(): void {
  const done = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  // A pad press does not count as a gesture in every browser, and a portal may forbid it.
  done.catch((error: unknown) => console.info('Full screen was refused', error));
}

/** On touch the browser only accepts the request once the finger is lifted. */
function toggleFullscreen(game: Game): void {
  if (game.controls.device === 'touch' && !navigator.userActivation?.isActive) window.addEventListener('pointerup', switchFullscreen, { once: true });
  else switchFullscreen();
}

/** Items of the options page, the same in the title and in the pause. `more` goes before the way back. */
export function optionItems(game: Game, back: () => void, more: readonly MenuItem[] = []): MenuItem[] {
  const levels = NAMES.map(([name, text]): MenuItem => ({
    label: text,
    value: () => String(game.save.value.options[name]),
    change: (by) => {
      game.save.set(withOption(game.save.value, name, game.save.value.options[name] + by));
      game.sounds.setLevels(game.save.value.options);
    },
  }));
  return [
    ...levels,
    ...(document.fullscreenEnabled ? [{ label: 'Tela cheia', value: () => (document.fullscreenElement ? 'Ligada' : 'Desligada'), act: () => toggleFullscreen(game) }] : []),
    ...more,
    { label: 'Voltar', act: back },
  ];
}

export const BINDING_HELP = 'Escolha uma ação e aperte o novo comando.';
const REFUSED = 'Esse comando já tem dono no jogo ou no navegador. Tente outro.';

function setBindings(game: Game, bindings: Bindings): void {
  game.controls.bindings = bindings;
  game.save.set({ ...game.save.value, bindings });
}

/** One item for each action of the device in use. `say` shows a line to the player. */
export function bindingItems(game: Game, back: () => void, say: (text: string) => void): MenuItem[] {
  const { controls } = game;
  const { device } = controls;
  const typing = device === 'keyboard';
  const cancel = typing ? 'Esc cancela.' : 'O botão de pausa cancela.';
  let waiting: Action | null = null;
  const rows = (typing ? ACTIONS : PAD_ACTIONS).map((action): MenuItem => ({
    label: ACTION_NAMES[action],
    value: () => (waiting === action ? 'Aperte...' : typing ? keyName(controls.bindings.keys[action]) : buttonName(controls.bindings.pad[action as PadAction], device)),
    act: () => {
      waiting = action;
      say(`Novo comando para "${ACTION_NAMES[action]}". ${cancel}`);
      controls.listen((answer, refused) => {
        if (refused) {
          say(`${REFUSED} ${cancel}`);
          return;
        }
        waiting = null;
        if (typeof answer === 'string') setBindings(game, rebindKey(controls.bindings, action, answer));
        else if (answer !== null) setBindings(game, rebindPad(controls.bindings, action as PadAction, answer));
        if (answer !== null) game.sounds.play('ui_ok', 0.7);
        say(BINDING_HELP);
      });
    },
  }));
  return [
    ...rows,
    { label: 'Restaurar o padrão', act: () => { setBindings(game, typing ? { ...controls.bindings, keys: DEFAULT_BINDINGS.keys } : { ...controls.bindings, pad: DEFAULT_BINDINGS.pad }); say('Comandos de volta ao padrão.'); } },
    { label: 'Voltar', act: back },
  ];
}
