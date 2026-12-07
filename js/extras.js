// Fullscreen, version label, service worker and gamepad menu navigation.
(function () {
  'use strict';

  const VERSION = '1.2.0';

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
    'screen-versus': 'btn-versus-back',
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
    return Array.from(screen.querySelectorAll(FOCUSABLE)).filter(el => el.offsetParent !== null && !el.disabled);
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
      start: button(9),
      // Right stick, used to scroll long screens.
      scroll: pads.map(p => p.axes[3] || 0).find(v => Math.abs(v) > 0.3) || 0
    };
  }

  function poll() {
    requestAnimationFrame(poll);
    const game = window.legioGame;
    const pad = read_pad();
    if (!game || !pad) return;

    // The common menu handles the gamepad on its own.
    if (window.Salle.isOpen()) {
      previous = pad;
      return;
    }

    const pressed = key => pad[key] && !previous[key];

    if (pressed('select')) {
      if (game.state === 'playing' || game.state === 'paused') game.toggleHeadquarters();
      else if (game.state !== 'versus') toggle_fullscreen();
    }
    // Start opens the common menu (js/socle.js), except over a game window where it closes it.
    if (pressed('start') && game.openWindow()) {
      document.getElementById(BACK_BUTTONS[game.openWindow()]).click();
      previous = pad;
      return;
    }

    const screen = game.state === 'playing' || game.state === 'versus' ? null : visible_screen();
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

    // Codex: up and down scroll the entries, left and right move between the buttons.
    const reading = screen.id === 'screen-codex';
    const body = screen.querySelector('.modal-body');
    if (body) {
      const move = pad.scroll || (reading ? (pad.down ? 1 : 0) - (pad.up ? 1 : 0) : 0);
      if (move) body.scrollTop += move * 14;
    }
    const step = ((!reading && pressed('down')) || (!adjustable && pressed('right'))) ? 1
      : ((!reading && pressed('up')) || (!adjustable && pressed('left'))) ? -1 : 0;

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
