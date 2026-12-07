/*
 * Common pause and settings menu of "La salle de jeux". Same file in every game.
 * Load it BEFORE any game script, then call Salle.init(options) once.
 *
 * Salle.init({
 *   id: 'game-id',                         storage key
 *   music: true,                           show the music slider
 *   sfx: true,                             show the sound effects slider
 *   onVolume: ({ music, sfx }) => {},      values 0..1, called at init and on change
 *   difficulty: true,                      show Facile / Normal / Difficile
 *   onDifficulty: (level) => {},           'facile' | 'normal' | 'difficile'
 *   controls: [['Action', 'Clavier', 'Manette'], ...],
 *   onPause: () => {}, onResume: () => {},
 *   onTitle: () => {},                     optional "Retour au titre" (asks first)
 *   canTitle: () => true,                  false hides it (already on the title screen)
 *   onLeave: () => {},                     called just before leaving for the hub
 *   leaveWarning: 'text',                  what is lost when leaving
 *   canOpenByKey: () => true,              false lets Escape reach the game
 *   canOpenByPad: () => true,              false lets Start reach the game
 *   button: { top: '8px', left: '8px' }    floating button position, or false
 * });
 *
 * Salle.open(), Salle.close(), Salle.isOpen(), Salle.confirm(text, opts) -> Promise<boolean>,
 * Salle.goPortal(), Salle.volume(), Salle.difficulty()
 */
(function () {
  'use strict';

  const PORTAL = 'https://salle-de-jeux-louis.vercel.app';
  const LEVELS = ['facile', 'normal', 'difficile'];
  const LEVEL_NAMES = { facile: 'Facile', normal: 'Normal', difficile: 'Difficile' };

  // Keep track of audio contexts so a hidden tab goes silent.
  const contexts = [];
  const suspended = [];
  const Native = window.AudioContext || window.webkitAudioContext;
  if (Native) {
    const Tracked = class extends Native {
      constructor(...args) { super(...args); contexts.push(this); }
    };
    window.AudioContext = Tracked;
    if (window.webkitAudioContext) window.webkitAudioContext = Tracked;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      contexts.forEach((c) => { if (c.state === 'running') { suspended.push(c); c.suspend(); } });
    } else {
      suspended.splice(0).forEach((c) => c.resume());
    }
  });

  let options = { id: 'jeu', controls: [] };
  let settings = { music: 0.8, sfx: 0.8, difficulty: 'normal' };
  let root = null;
  let panel = null;
  let items = [];
  let index = 0;
  let view = null;            // null (closed) | 'menu' | 'controls' | 'confirm'
  let settling = false;       // true until pad buttons are released after closing
  let pending = null;         // resolver of the current confirm dialog
  let confirm_return = null;
  let paused = false;

  const storage_key = () => 'salle_reglages_' + options.id;

  function load() {
    try { settings = { ...settings, ...JSON.parse(localStorage.getItem(storage_key()) || '{}') }; } catch (e) { /* defaults */ }
    if (!LEVELS.includes(settings.difficulty)) settings.difficulty = 'normal';
  }
  function save() {
    try { localStorage.setItem(storage_key(), JSON.stringify(settings)); } catch (e) { /* private mode */ }
  }
  function apply_volume() {
    if (options.onVolume) options.onVolume({ music: settings.music, sfx: settings.sfx });
  }

  function element(tag, class_name, text) {
    const el = document.createElement(tag);
    if (class_name) el.className = class_name;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function build() {
    if (root) return;
    const style = element('style');
    style.textContent = [
      '.sj-veil{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(6,6,14,.78);padding:12px;font-family:system-ui,sans-serif}',
      '.sj-veil[hidden]{display:none}',
      '.sj-panel{width:min(420px,100%);max-height:100%;overflow:auto;background:#15162b;color:#f4f0e2;border:2px solid #d9a441;border-radius:14px;padding:16px;box-shadow:0 20px 60px rgba(0,0,0,.6)}',
      '.sj-panel h2{margin:0 0 12px;text-align:center;font-size:20px;color:#f6c453}',
      '.sj-panel p{margin:0 0 14px;text-align:center;line-height:1.45;white-space:pre-line}',
      '.sj-item{display:flex;justify-content:space-between;gap:10px;width:100%;margin:6px 0;padding:10px 14px;border:1px solid #4a4c72;border-radius:9px;background:#222442;color:inherit;font:inherit;font-size:15px;cursor:pointer;text-align:left}',
      '.sj-item.sj-on{border-color:#f6c453;background:#3a3358;outline:2px solid #f6c453}',
      '.sj-value{color:#f6c453;white-space:nowrap}',
      '.sj-table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:10px}',
      '.sj-table td,.sj-table th{border-bottom:1px solid #35375a;padding:5px 4px;text-align:left;vertical-align:top}',
      '.sj-fab{position:fixed;z-index:2147482000;width:38px;height:38px;border-radius:9px;border:1px solid #d9a441;background:rgba(21,22,43,.85);color:#f6c453;font-size:17px;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}'
    ].join('');
    document.head.appendChild(style);
    root = element('div', 'sj-veil');
    root.hidden = true;
    panel = element('div', 'sj-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    root.appendChild(panel);
    // Clicks and touches inside the menu must not reach the game underneath.
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'touchstart', 'touchend'].forEach((type) => {
      root.addEventListener(type, (event) => event.stopPropagation());
    });
    document.body.appendChild(root);
  }

  function highlight() {
    items.forEach((item, i) => item.el.classList.toggle('sj-on', i === index));
    if (items[index]) items[index].el.scrollIntoView({ block: 'nearest' });
  }

  function add_item(label, handlers, value) {
    const el = element('button', 'sj-item');
    el.type = 'button';
    el.appendChild(element('span', '', label));
    const shown = element('span', 'sj-value', value ? value() : '');
    el.appendChild(shown);
    const item = {
      el,
      press: handlers.press || (() => handlers.shift && handlers.shift(1, true)),
      shift: handlers.shift || null,
      refresh: () => { shown.textContent = value ? value() : ''; }
    };
    const position = items.length;
    el.addEventListener('click', (event) => {
      index = position;
      highlight();
      // A click on the left half of a slider lowers it, on the right half raises it.
      if (item.shift && event.clientX) {
        const box = el.getBoundingClientRect();
        item.shift(event.clientX < box.left + box.width / 2 ? -1 : 1, false);
        item.refresh();
      } else {
        item.press();
        item.refresh();
      }
    });
    items.push(item);
    panel.appendChild(el);
  }

  function volume_item(label, key) {
    add_item(label, {
      shift: (step, wrap) => {
        let next = Math.round(settings[key] * 5) + step;
        if (next > 5) next = wrap ? 0 : 5;
        if (next < 0) next = 0;
        settings[key] = next / 5;
        save();
        apply_volume();
      }
    }, () => '◀ ' + Math.round(settings[key] * 100) + ' % ▶');
  }

  function render(next_view) {
    view = next_view;
    panel.textContent = '';
    items = [];
    index = 0;
    if (view === 'menu') {
      panel.appendChild(element('h2', '', 'Pause'));
      add_item('Reprendre', { press: close });
      if (options.music) volume_item('Musique', 'music');
      if (options.sfx) volume_item('Bruitages', 'sfx');
      if (options.difficulty) {
        add_item('Difficulté', {
          shift: (step) => {
            const at = (LEVELS.indexOf(settings.difficulty) + step + LEVELS.length) % LEVELS.length;
            settings.difficulty = LEVELS[at];
            save();
            if (options.onDifficulty) options.onDifficulty(settings.difficulty);
          }
        }, () => '◀ ' + LEVEL_NAMES[settings.difficulty] + ' ▶');
      }
      if (document.documentElement.requestFullscreen) {
        add_item('Plein écran', {
          press: () => {
            if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
            else document.documentElement.requestFullscreen().catch(() => {});
          }
        });
      }
      if (options.controls && options.controls.length) add_item('Commandes', { press: () => render('controls') });
      if (options.onTitle && (!options.canTitle || options.canTitle())) {
        add_item('Retour au titre', {
          press: () => ask('Revenir au titre ?\n' + (options.leaveWarning || 'La partie en cours sera interrompue.'), { ok: 'Revenir au titre' })
            .then((yes) => { if (yes) { close(); options.onTitle(); } })
        });
      }
      add_item('Salle de jeux', { press: go_portal });
    } else {
      panel.appendChild(element('h2', '', 'Commandes'));
      const table = element('table', 'sj-table');
      [['Action', 'Clavier', 'Manette'], ...options.controls].forEach((row, i) => {
        const line = element('tr');
        row.forEach((cell) => line.appendChild(element(i ? 'td' : 'th', '', cell)));
        table.appendChild(line);
      });
      panel.appendChild(table);
      add_item('Retour', { press: () => render('menu') });
    }
    highlight();
  }

  function show() {
    build();
    root.hidden = false;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  function open() {
    if (view) return;
    show();
    paused = true;
    if (options.onPause) options.onPause();
    render('menu');
  }

  function hide() {
    view = null;
    root.hidden = true;
    settling = read_pad().any;
  }

  function close() {
    if (!view) return;
    if (view === 'confirm') { answer(false); return; }
    hide();
    if (paused) {
      paused = false;
      if (options.onResume) options.onResume();
    }
  }

  // Confirm dialog usable with mouse, touch, keyboard and gamepad.
  function ask(text, opts) {
    const labels = { ok: 'Oui', cancel: 'Annuler', ...(opts || {}) };
    if (pending) answer(false);
    confirm_return = view === 'confirm' ? confirm_return : view;
    show();
    view = 'confirm';
    panel.textContent = '';
    items = [];
    index = 0;
    panel.appendChild(element('p', '', text));
    add_item(labels.cancel, { press: () => answer(false) });
    add_item(labels.ok, { press: () => answer(true) });
    highlight();
    return new Promise((resolve) => { pending = resolve; });
  }

  function answer(value) {
    const resolve = pending;
    pending = null;
    if (confirm_return) render(confirm_return);
    else hide();
    confirm_return = null;
    if (resolve) resolve(value);
  }

  function go_portal() {
    const was_open = Boolean(view);
    if (!was_open && options.onPause) options.onPause();
    ask('Quitter le jeu pour revenir à la salle de jeux ?\n' + (options.leaveWarning || 'La partie en cours sera interrompue.'),
      { ok: 'Quitter le jeu', cancel: 'Rester' })
      .then((yes) => {
        if (yes) {
          if (options.onLeave) options.onLeave();
          window.location.href = PORTAL;
        } else if (!was_open && options.onResume) {
          options.onResume();
        }
      });
  }

  function move(step) {
    index = (index + step + items.length) % items.length;
    highlight();
  }
  function adjust(step) {
    const item = items[index];
    if (!item) return;
    if (item.shift) { item.shift(step, false); item.refresh(); }
    else if (view === 'confirm') move(step);
  }
  function press() {
    const item = items[index];
    if (item) { item.press(); item.refresh(); }
  }
  function back() {
    if (view === 'confirm') answer(false);
    else if (view === 'controls') render('menu');
    else close();
  }

  // Registered first, in the capture phase: while open, the game sees no key press.
  window.addEventListener('keydown', (event) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((event.target && event.target.tagName) || '');
    if (!view) {
      if (event.code === 'Escape' && !event.repeat && !typing && (!options.canOpenByKey || options.canOpenByKey())) {
        event.preventDefault();
        event.stopImmediatePropagation();
        open();
      }
      return;
    }
    event.stopImmediatePropagation();
    if (event.code === 'Tab' || event.code === 'F5' || event.code === 'F12' || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (event.code === 'ArrowUp' || event.code === 'KeyW') move(-1);
    else if (event.code === 'ArrowDown' || event.code === 'KeyS') move(1);
    else if (event.code === 'ArrowLeft' || event.code === 'KeyA') adjust(-1);
    else if (event.code === 'ArrowRight' || event.code === 'KeyD') adjust(1);
    else if (event.repeat) return;
    else if (event.code === 'Enter' || event.code === 'NumpadEnter' || event.code === 'Space') press();
    else if (event.code === 'Escape' || event.code === 'Backspace') back();
  }, true);

  function read_pad() {
    const state = { any: false, up: false, down: false, left: false, right: false, ok: false, back: false, start: false };
    const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
    pads.forEach((pad) => {
      if (!pad || !pad.connected) return;
      const held = (i) => Boolean(pad.buttons[i] && pad.buttons[i].pressed);
      state.up = state.up || held(12) || pad.axes[1] < -0.55;
      state.down = state.down || held(13) || pad.axes[1] > 0.55;
      state.left = state.left || held(14) || pad.axes[0] < -0.55;
      state.right = state.right || held(15) || pad.axes[0] > 0.55;
      state.ok = state.ok || held(0);
      state.back = state.back || held(1);
      state.start = state.start || held(9);
      state.any = state.any || pad.buttons.some((b) => b.pressed);
    });
    return state;
  }

  let previous = null;
  function poll() {
    requestAnimationFrame(poll);
    const now = read_pad();
    const before = previous || now;
    previous = now;
    const pressed = (key) => now[key] && !before[key];
    if (settling && !now.any) settling = false;
    if (!view) {
      if (!settling && pressed('start') && (!options.canOpenByPad || options.canOpenByPad())) open();
      return;
    }
    if (pressed('up')) move(-1);
    if (pressed('down')) move(1);
    if (pressed('left')) adjust(-1);
    if (pressed('right')) adjust(1);
    if (pressed('ok')) press();
    else if (pressed('back')) back();
    else if (pressed('start')) close();
  }
  requestAnimationFrame(poll);

  function init(user_options) {
    options = { controls: [], music: false, sfx: false, ...user_options };
    load();
    build();
    if (options.button !== false) {
      const fab = element('button', 'sj-fab');
      // Inline icon: the pause glyph is missing from some system fonts.
      fab.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>';
      fab.type = 'button';
      fab.title = 'Pause et réglages (Échap)';
      fab.setAttribute('aria-label', 'Pause et réglages');
      Object.assign(fab.style, options.button || { top: '8px', left: '8px' });
      ['pointerdown', 'mousedown', 'touchstart'].forEach((type) => fab.addEventListener(type, (e) => e.stopPropagation()));
      fab.addEventListener('click', (event) => { event.stopPropagation(); open(); });
      document.body.appendChild(fab);
    }
    apply_volume();
    if (options.difficulty && options.onDifficulty) options.onDifficulty(settings.difficulty);
  }

  window.Salle = {
    init,
    open,
    close,
    isOpen: () => Boolean(view) || settling,
    confirm: ask,
    goPortal: go_portal,
    volume: () => ({ music: settings.music, sfx: settings.sfx }),
    difficulty: () => settings.difficulty
  };
})();
