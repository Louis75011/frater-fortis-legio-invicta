// Fullscreen, version label, service worker and gamepad menu navigation (any connected pad drives the menus).
(function () {
  'use strict';

  const VERSION = '1.8.0';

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
  let previous = new Map();     // last state of each pad: edges are found pad by pad, so a held button elsewhere hides nothing
  let intro_seen = false;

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

  // One state per connected pad.
  function read_pads() {
    if (!navigator.getGamepads) return [];
    return Array.from(navigator.getGamepads()).filter(p => p && p.connected).map((p) => {
      const button = i => Boolean(p.buttons[i] && p.buttons[i].pressed);
      return {
        id: p.index,
        up: button(12) || p.axes[1] < -0.6,
        down: button(13) || p.axes[1] > 0.6,
        left: button(14) || p.axes[0] < -0.6,
        right: button(15) || p.axes[0] > 0.6,
        ok: button(0),
        back: button(1),
        select: button(8),
        // Right stick, used to scroll long screens.
        scroll: Math.abs(p.axes[3] || 0) > 0.3 ? p.axes[3] : 0
      };
    });
  }

  function poll() {
    requestAnimationFrame(poll);
    const game = window.legioGame;
    const pads = read_pads();
    if (!game || !pads.length) { previous = new Map(); return; }
    const remember = () => { previous = new Map(pads.map(p => [p.id, p])); };

    // The opening screens (js/intro.js) own the pad until they are skipped; the press that skips them is not a menu press.
    if (window.SalleIntro && window.SalleIntro.active()) { intro_seen = true; remember(); return; }
    if (intro_seen) { intro_seen = false; remember(); return; }

    // The common menu (js/socle.js) handles the gamepad on its own, Start included, over every screen.
    if (window.Salle.isOpen()) { remember(); return; }

    // A press counts when any pad has just pressed the button; a button another pad holds hides nothing.
    const pressed = key => pads.some(p => p[key] && !(previous.get(p.id) || {})[key]);
    const held = key => pads.some(p => p[key]);
    const scroll = (pads.map(p => p.scroll).find(v => v) || 0);

    if (pressed('select')) {
      if (game.state === 'playing' || game.state === 'paused') game.toggleHeadquarters();
      else if (game.state !== 'versus') toggle_fullscreen();
    }

    const screen = game.state === 'playing' || game.state === 'versus' ? null : visible_screen();
    if (!screen) {
      if (last_screen) paint([]);
      last_screen = '';
      remember();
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
      const move = scroll || (reading ? (held('down') ? 1 : 0) - (held('up') ? 1 : 0) : 0);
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
    remember();
  }

  requestAnimationFrame(poll);
})();
