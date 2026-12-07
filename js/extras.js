// Fullscreen, version label, service worker and gamepad menu navigation.
(function () {
  'use strict';

  const VERSION = '1.0.0';

  const version_label = document.getElementById('app-version');
  if (version_label) version_label.textContent = 'v' + VERSION;

  function toggle_fullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }

  const fullscreen_button = document.getElementById('btn-fullscreen');
  fullscreen_button.addEventListener('click', () => {
    toggle_fullscreen();
    fullscreen_button.blur();
  });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  const BACK_BUTTONS = {
    'screen-campaign': 'btn-campaign-back',
    'screen-codex': 'btn-codex-back',
    'screen-settings': 'btn-settings-back',
    'screen-pause': 'btn-resume'
  };
  const FOCUSABLE = 'button, select, input, .level-card';

  let focus_index = 0;
  let last_screen = '';
  let previous = {};

  function visible_screen() {
    return Array.from(document.querySelectorAll('.screen-overlay')).find(el => !el.classList.contains('hidden'));
  }

  function items_of(screen) {
    return Array.from(screen.querySelectorAll(FOCUSABLE)).filter(el => el.offsetParent !== null);
  }

  function paint(items) {
    document.querySelectorAll('.pad-focus').forEach(el => el.classList.remove('pad-focus'));
    const el = items[focus_index];
    if (!el) return;
    el.classList.add('pad-focus');
    el.scrollIntoView({ block: 'nearest' });
  }

  function adjust(el, step) {
    if (el.tagName === 'SELECT') {
      const next = Math.max(0, Math.min(el.options.length - 1, el.selectedIndex + step));
      if (next === el.selectedIndex) return;
      el.selectedIndex = next;
      el.dispatchEvent(new Event('change'));
    } else {
      el.value = Number(el.value) + step * 10;
      el.dispatchEvent(new Event('input'));
    }
  }

  function read_pad() {
    if (!navigator.getGamepads) return null;
    const pads = Array.from(navigator.getGamepads()).filter(p => p && p.connected);
    if (!pads.length) return null;
    const any = test => pads.some(test);
    const button = i => any(p => p.buttons[i] && p.buttons[i].pressed);
    return {
      up: button(12) || any(p => p.axes[1] < -0.6),
      down: button(13) || any(p => p.axes[1] > 0.6),
      left: button(14) || any(p => p.axes[0] < -0.6),
      right: button(15) || any(p => p.axes[0] > 0.6),
      ok: button(0),
      back: button(1),
      select: button(8),
      start: button(9)
    };
  }

  function poll() {
    requestAnimationFrame(poll);
    const game = window.legioGame;
    const pad = read_pad();
    if (!game || !pad) return;

    const pressed = key => pad[key] && !previous[key];

    if (pressed('select')) toggle_fullscreen();
    if (pressed('start')) {
      if (game.state === 'playing') game.pauseGame();
      else if (game.state === 'paused') game.resumeGame();
      previous = pad;
      return;
    }

    const screen = game.state === 'playing' ? null : visible_screen();
    if (!screen) {
      if (last_screen) paint([]);
      last_screen = '';
      previous = pad;
      return;
    }

    let items = items_of(screen);
    if (screen.id !== last_screen) {
      last_screen = screen.id;
      focus_index = 0;
      paint(items);
    }

    const current = items[focus_index];
    const adjustable = current && (current.tagName === 'SELECT' || current.tagName === 'INPUT');
    const step = (pressed('down') || (!adjustable && pressed('right'))) ? 1
      : (pressed('up') || (!adjustable && pressed('left'))) ? -1 : 0;

    if (step) {
      focus_index = (focus_index + step + items.length) % items.length;
      paint(items);
    } else if (adjustable && (pressed('left') || pressed('right'))) {
      adjust(current, pressed('right') ? 1 : -1);
    } else if (pressed('ok') && current) {
      current.click();
      // Some screens rebuild their content after a click.
      items = items_of(screen);
      focus_index = Math.min(focus_index, Math.max(0, items.length - 1));
      paint(items);
    } else if (pressed('back') && BACK_BUTTONS[screen.id]) {
      document.getElementById(BACK_BUTTONS[screen.id]).click();
    }
    previous = pad;
  }

  requestAnimationFrame(poll);
})();
