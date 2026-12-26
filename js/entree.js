/*
 * Entrées en scène et vibrations, communes aux jeux de la salle. Fichier facultatif :
 * un jeu qui ne le déclare pas dans « communs » (jeu.json) ne change pas.
 * À charger après socle.js et avant le jeu.
 *
 *   SalleEntree.montrer({
 *     nom: 'GIGAS ALPIUM',                 obligatoire
 *     titre: 'Le Géant des Alpes',         ligne sous le nom
 *     replique: '« Nul ne passe. »',       facultatif
 *     couleur: '#e2493b',                  liseré et nom
 *     portrait: (ctx, l, h, t) => {},      dessin du portrait, rappelé à chaque image (t en secondes)
 *     duree: 3.6,                          fermeture seule, en secondes
 *   }) -> Promise                          résolue à la fermeture
 *
 *   SalleEntree.ouverte()                  true tant que le carton est à l'écran : le jeu gèle sa mise à jour
 *   SalleEntree.fermer()
 *
 *   SalleEntree.vibrer(manette, ms, force) manette : index dans getGamepads(), ou null pour toutes ; force 0..1
 *   SalleEntree.reglage                    ligne à ajouter aux « toggles » de Salle.init
 */
(function () {
  'use strict';

  const KEY = 'salle_vibration';
  const MIN_SHOWN = 500;   // ms before a press may close the card, so a held fire button does not skip it
  let current = null;

  const css = `
.entree{position:fixed;inset:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;background:rgba(6,8,18,.62);animation:entree-fond .25s ease-out}
.entree-bande{display:flex;align-items:center;gap:clamp(12px,3vw,36px);width:100%;padding:clamp(10px,3vh,28px) 4vw;box-sizing:border-box;background:linear-gradient(90deg,#0b1024,#1b2450 55%,#0b1024);border-top:4px solid var(--c);border-bottom:4px solid var(--c);animation:entree-bande .38s cubic-bezier(.2,.9,.2,1)}
.entree canvas{flex:0 0 auto;width:min(34vh,30vw);height:min(34vh,30vw);animation:entree-portrait .55s cubic-bezier(.2,.9,.2,1)}
.entree-texte{flex:1;min-width:0;font-family:Georgia,'Times New Roman',serif;color:#f6efdc;animation:entree-texte .5s .12s both}
.entree-nom{margin:0;overflow-wrap:anywhere;font-size:clamp(18px,min(6vh,7vw),52px);font-weight:900;letter-spacing:.04em;color:var(--c);text-shadow:0 3px 0 rgba(0,0,0,.6)}
.entree-titre{margin:.2em 0 0;font-size:clamp(14px,3vh,24px)}
.entree-replique{margin:.6em 0 0;font-size:clamp(13px,2.6vh,21px);font-style:italic;color:#d9d2bd}
.entree-passer{position:absolute;bottom:3vh;right:4vw;font:600 13px system-ui,sans-serif;color:#aab0c8}
@keyframes entree-fond{from{opacity:0}}
@keyframes entree-bande{from{transform:scaleY(0)}}
@keyframes entree-portrait{from{transform:translateX(-60vw)}}
@keyframes entree-texte{from{opacity:0;transform:translateX(12vw)}}
@media (prefers-reduced-motion:reduce){.entree,.entree *{animation:none!important}}`;

  const pads = () => (navigator.getGamepads ? Array.from(navigator.getGamepads()) : []).filter((p) => p && p.connected);
  const pressed = () => pads().some((p) => [0, 1, 9].some((i) => p.buttons[i] && p.buttons[i].pressed));

  function close() {
    if (!current) return;
    const c = current;
    current = null;
    cancelAnimationFrame(c.frame);
    window.removeEventListener('keydown', c.onKey, true);
    c.node.remove();
    c.resolve();
  }

  function show(opts) {
    if (current) return current.promise.then(() => show(opts));
    if (!document.getElementById('entree-css')) {
      const style = document.createElement('style');
      style.id = 'entree-css';
      style.textContent = css;
      document.head.appendChild(style);
    }
    const node = document.createElement('div');
    node.className = 'entree';
    node.setAttribute('role', 'dialog');
    node.style.setProperty('--c', opts.couleur || '#f3af21');
    const band = document.createElement('div');
    band.className = 'entree-bande';
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 240;
    const texts = document.createElement('div');
    texts.className = 'entree-texte';
    [['h2', 'entree-nom', opts.nom], ['p', 'entree-titre', opts.titre], ['p', 'entree-replique', opts.replique]].forEach(([tag, cls, value]) => {
      if (!value) return;
      const el = document.createElement(tag);
      el.className = cls;
      el.textContent = value;
      texts.appendChild(el);
    });
    const skip = document.createElement('span');
    skip.className = 'entree-passer';
    skip.textContent = 'Toucher, Entrée ou A pour passer';
    if (opts.portrait) band.appendChild(canvas);
    band.appendChild(texts);
    node.append(band, skip);
    document.body.appendChild(node);

    const c = current = { node };
    c.promise = new Promise((resolve) => { c.resolve = resolve; });
    const start = performance.now();
    const ready = () => performance.now() - start > MIN_SHOWN;
    let wasDown = true;
    const ctx = canvas.getContext('2d');
    const tick = () => {
      if (current !== c) return;
      const t = (performance.now() - start) / 1000;
      if (opts.portrait) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, 240, 240);
        ctx.imageSmoothingEnabled = false;
        ctx.save();
        try { opts.portrait(ctx, 240, 240, t); } catch (e) { /* a portrait never stops the game */ }
        ctx.restore();
      }
      const down = pressed();
      if (t > (opts.duree || 3.6) || (down && !wasDown && ready())) { close(); return; }
      wasDown = down;
      c.frame = requestAnimationFrame(tick);
    };
    c.onKey = (e) => {
      if (e.key === 'F5' || e.key === 'F11' || e.key === 'F12') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat && ready() && ['Enter', 'Space', 'Escape', 'NumpadEnter'].includes(e.code)) close();
    };
    window.addEventListener('keydown', c.onKey, true);
    node.addEventListener('pointerdown', (e) => { e.preventDefault(); if (ready()) close(); });
    c.frame = requestAnimationFrame(tick);
    return c.promise;
  }

  const enabled = () => { try { return localStorage.getItem(KEY) !== 'non'; } catch (e) { return true; } };

  function rumble(index, ms = 120, force = 0.6) {
    if (!enabled() || !navigator.getGamepads) return;
    const all = Array.from(navigator.getGamepads());
    const targets = index === null || index === undefined ? all : [all[index]];
    const level = Math.max(0, Math.min(1, force));
    targets.forEach((pad) => {
      const motor = pad && pad.vibrationActuator;
      if (!motor || !motor.playEffect) return;
      motor.playEffect('dual-rumble', { duration: ms, strongMagnitude: level, weakMagnitude: level * 0.6 }).catch(() => {});
    });
  }

  // The menu of socle.js listens first: while a card is up, Escape and Start must not open it over the card.
  if (window.Salle && window.Salle.init) {
    const init = window.Salle.init;
    window.Salle.init = (opts = {}) => init({
      ...opts,
      canOpenByKey: () => !current && (!opts.canOpenByKey || opts.canOpenByKey()),
      canOpenByPad: () => !current && (!opts.canOpenByPad || opts.canOpenByPad())
    });
  }

  window.SalleEntree = {
    montrer: show,
    ouverte: () => !!current,
    fermer: close,
    vibrer: rumble,
    reglage: {
      label: 'Vibration des manettes',
      get: enabled,
      set: (on) => { try { localStorage.setItem(KEY, on ? 'oui' : 'non'); } catch (e) { /* private mode */ } }
    }
  };
})();
