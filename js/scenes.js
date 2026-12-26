// Staging: the opening of the campaign, the entrance of each boss (common card, js/entree.js)
// and the gamepad vibrations. Loaded after the other additions.
(function () {
  'use strict';

  const OPENING_KEY = 'frater_fortis_ouverture';

  /* ------------------------------------------------------------------ vibrations */

  // Index in navigator.getGamepads() of the pad of player 0 or 1; null: every pad (one human).
  function padOf(player) {
    if (player === null) return null;
    const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter((p) => p && p.connected) : [];
    return pads[player] ? pads[player].index : -1;
  }
  const buzz = (player, ms, force) => {
    const index = padOf(player);
    if (index !== -1) window.SalleEntree.vibrer(index, ms, force);
  };
  window.FraterVibration = { player: (player) => buzz(player, 260, 0.8) };

  const previousHurt = Player.prototype.hurt;
  Player.prototype.hurt = function (game, fell) {
    const before = this.lives;
    previousHurt.call(this, game, fell);
    if (this.lives < before) buzz(game.padsShared() ? null : this.index, 260, 0.8);
  };

  let lastBlast = 0;
  const previousExplosion = Game.prototype.triggerExplosion;
  Game.prototype.triggerExplosion = function (x, y, radius, damage, hurtEnemies) {
    previousExplosion.call(this, x, y, radius, damage, hurtEnemies);
    // Not while piloting the helicopter: the bombing never stops there.
    if (this.heli && this.heli.departing) return;
    if (performance.now() - lastBlast < 160) return;
    lastBlast = performance.now();
    buzz(null, radius >= 60 ? 200 : 110, radius >= 60 ? 0.55 : 0.3);
  };

  const previousBossDamage = Boss.prototype.takeDamage;
  Boss.prototype.takeDamage = function (dmg, game) {
    const alive = !this.dead;
    previousBossDamage.call(this, dmg, game);
    if (alive && this.dead) buzz(null, 800, 1);
  };

  const previousMenu = window.Salle.init;
  window.Salle.init = (options) => previousMenu.call(window.Salle,
    { ...options, toggles: [...(options.toggles || []), window.SalleEntree.reglage] });

  /* ------------------------------------------------------------------ boss entrances */

  const ENTRANCES = {
    ferreus: ['Le centurion de fer du rempart', '« Nul ne franchit mon mur. »', '#93C5FD'],
    vipera: ['Le rapace blindé de la jungle', '« Courbez la tête, ou perdez-la. »', '#A3E635'],
    ignis: ['Le colosse des forges', '« La terre elle-même vous dévorera. »', '#FB923C'],
    machina: ['La machine de guerre de la forteresse', '« Rouez-les. Tous. »', '#F87171'],
    kassandrum: ['La souveraine d’Arx Tyranni', '« Vous ne passerez pas ! »', '#FACC15'],
    leviathan: ['La bête des profondeurs', '« La mer ne rend rien. »', '#67E8F9'],
    gigas: ['Le géant du col', '« Cette montagne est à moi. »', '#BAE6FD'],
    turris: ['La tour de siège qui marche', '« Une ville après l’autre. »', '#FDBA74'],
    draco: ['Le dragon des catacombes', '« Ici dorment les vôtres. Rejoignez-les. »', '#4ADE80']
  };

  function introduce(game) {
    const boss = game.boss;
    boss.introduced = true;
    const [titre, replique, couleur] = ENTRANCES[boss.bossStyle];
    game.sound.setTrack('furor');
    game.sound.playTone(70, 'sawtooth', 0.7, 0.2, 180);
    game.shakeAmount = 0;
    window.SalleEntree.montrer({
      nom: boss.name, titre, replique, couleur,
      portrait: (ctx, l, h, t) => window.FraterPortraits.boss(ctx, l, h, boss.bossStyle, t)
    }).then(() => game.input.endFrame());
  }

  /* ------------------------------------------------------------------ opening of the campaign */

  const SCENE_TIME = 11;
  let opening = null;

  const seen = () => { try { return localStorage.getItem(OPENING_KEY) === 'vue'; } catch (e) { return true; } };
  const remember = () => { try { localStorage.setItem(OPENING_KEY, 'vue'); } catch (e) { /* private mode */ } };

  const rect = (c, color, x, y, w, h) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  const poly = (c, color, points) => {
    c.fillStyle = color;
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.fill();
  };

  // t in seconds, on a w x h canvas; drawn in a 640-wide picture, 360 high.
  function scene(c, w, h, t, sansAide) {
    rect(c, '#000', 0, 0, w, h);
    const k = Math.min(w / 640, h / 360);
    c.save();
    c.translate((w - 640 * k) / 2, (h - 360 * k) / 2);
    c.scale(k, k);
    c.beginPath();
    c.rect(0, 0, 640, 360);
    c.clip();
    const act = t < 3.6 ? 0 : t < 7 ? 1 : 2;
    const local = t - [0, 3.6, 7][act];
    const sky = c.createLinearGradient(0, 0, 0, 300);
    const colors = [['#060A1F', '#1B2A5C'], ['#140507', '#6B1D12'], ['#14205A', '#E08A2E']][act];
    sky.addColorStop(0, colors[0]);
    sky.addColorStop(1, colors[1]);
    rect(c, sky, 0, 0, 640, 360);
    for (let i = 0; i < 60; i++) rect(c, `rgba(255,247,214,${act === 2 ? 0.25 : 0.7})`, (i * 107) % 640, (i * 53) % 170, 2, 2);

    if (act === 0) {
      // The watch fires of the limes go out, one after another.
      poly(c, '#0B1233', [[0, 280], [120, 210], [260, 260], [420, 190], [640, 270], [640, 360], [0, 360]]);
      rect(c, '#05081A', 0, 268, 640, 92);
      for (let x = 0; x < 640; x += 22) rect(c, '#05081A', x, 256, 13, 14);
      for (let i = 0; i < 5; i++) {
        const x = 60 + i * 130 - local * 6;
        rect(c, '#05081A', x, 190, 34, 90);
        poly(c, '#05081A', [[x - 8, 190], [x + 17, 166], [x + 42, 190]]);
        if (local < 0.6 + i * 0.55) {
          c.fillStyle = 'rgba(249,115,22,0.25)';
          c.beginPath(); c.arc(x + 17, 208, 26 + Math.sin(t * 9 + i) * 3, 0, Math.PI * 2); c.fill();
          poly(c, '#F97316', [[x + 8, 218], [x + 17, 194 + Math.sin(t * 13 + i) * 4], [x + 26, 218]]);
          rect(c, '#FDE047', x + 13, 210, 8, 8);
        } else {
          rect(c, 'rgba(148,163,184,0.45)', x + 14 + Math.sin(t * 3 + i) * 4, 196 - ((local - 0.6 - i * 0.55) * 18) % 50, 6, 10);
        }
      }
    } else if (act === 1) {
      // The iron horde carries the brothers away in cages.
      rect(c, '#14060A', 0, 282, 640, 78);
      for (let i = 0; i < 13; i++) {
        const x = 700 - local * 70 - i * 58 + 90;
        const bob = Math.abs(Math.sin(t * 8 + i)) * 4;
        rect(c, '#08030A', x, 244 - bob, 22, 30);
        rect(c, '#08030A', x + 3, 228 - bob, 16, 18);
        rect(c, '#08030A', x + 2, 274 - bob, 6, 10 + bob); rect(c, '#08030A', x + 14, 274 - bob, 6, 10 + bob);
        rect(c, '#EF4444', x + 5, 235 - bob, 4, 3);
        rect(c, '#08030A', x - 6, 196 - bob, 3, 78);
        poly(c, '#08030A', [[x - 10, 198 - bob], [x - 4.5, 182 - bob], [x + 1, 198 - bob]]);
      }
      for (const [i, id] of [[0, 'seneca'], [1, 'luigus'], [2, 'florianus']]) {
        const x = 560 - local * 70 + i * 120;
        rect(c, '#3F3F46', x - 30, 230, 60, 6);
        c.save(); c.translate(x, 228); c.scale(1.3, 1.3); PixelRenderer.drawHero(c, 0, 0, -1, id, 0, 0, 0, 0); c.restore();
        for (let b = -28; b <= 28; b += 11) rect(c, '#A1A1AA', x + b, 168, 3, 64);
        rect(c, '#A1A1AA', x - 30, 166, 62, 5);
        for (const wx of [-20, 20]) { c.fillStyle = '#27272A'; c.beginPath(); c.arc(x + wx, 262, 20, 0, Math.PI * 2); c.fill(); }
      }
    } else {
      // Dawn: the eight stand up again.
      c.fillStyle = '#FDE68A';
      c.beginPath(); c.arc(320, 292 - Math.min(local, 3) * 20, 56, 0, Math.PI * 2); c.fill();
      poly(c, '#111A3D', [[0, 300], [150, 250], [320, 296], [500, 246], [640, 296], [640, 360], [0, 360]]);
      rect(c, '#0A0F26', 0, 300, 640, 60);
      Object.keys(HERO_DATA).forEach((id, i) => {
        const goal = 96 + i * 64;
        const start = i < 4 ? goal - 420 : goal + 420;
        const p = Math.min(1, local / (1.5 + (i % 3) * 0.2));
        const x = start + (goal - start) * (1 - (1 - p) * (1 - p));
        c.save(); c.translate(x, 304); c.scale(1.9, 1.9);
        PixelRenderer.drawHero(c, 0, 0, i < 4 ? 1 : -1, id, p < 1 ? t : 0, 0, 0, 0);
        c.restore();
      });
      if (local > 1.4) {
        c.globalAlpha = Math.min(1, (local - 1.4) * 1.6);
        c.textAlign = 'center';
        c.font = '900 58px Georgia, serif';
        c.fillStyle = '#5C1018'; c.fillText('FRATER FORTIS', 320, 104);
        c.fillStyle = '#F3AF21'; c.fillText('FRATER FORTIS', 320, 99);
        rect(c, '#C82333', 205, 116, 230, 32);
        c.font = '900 20px Georgia, serif';
        c.fillStyle = '#FFF'; c.fillText('LEGIO INVICTA', 320, 139);
        c.globalAlpha = 1;
      }
    }

    const captions = ['Une nuit d’hiver, les feux du limes s’éteignent.', 'La horde de fer emmène nos frères en cage.', 'La légion se relève. Personne ne reste derrière.'];
    c.textAlign = 'center';
    c.font = 'italic 17px Georgia, serif';
    rect(c, 'rgba(0,0,0,0.6)', 0, 318, 640, 30);
    c.fillStyle = '#F6EFDC';
    c.fillText(captions[act], 320, 338);
    // Black fade between the three pictures.
    const fade = Math.max(0, 1 - local / 0.45);
    if (fade > 0) rect(c, `rgba(0,0,0,${fade})`, 0, 0, 640, 360);
    c.restore();
    c.textAlign = 'right';
    c.font = `600 ${Math.max(11, Math.round(12 * Math.min(1.4, k)))}px system-ui, sans-serif`;
    c.fillStyle = '#8A93B5';
    if (!sansAide) c.fillText('Toucher, Entrée ou A pour passer', w - 14, h - 12);
  }

  function play() {
    if (opening) return opening.promise;
    remember();
    const canvas = document.createElement('canvas');
    canvas.id = 'frater-ouverture';
    canvas.setAttribute('aria-label', 'Ouverture de la campagne');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:2147481000;background:#000;touch-action:none';
    document.body.appendChild(canvas);
    const o = opening = {};
    o.promise = new Promise((resolve) => { o.resolve = resolve; });
    const start = performance.now();
    const ready = () => performance.now() - start > 600;
    const pressed = () => Array.from(navigator.getGamepads ? navigator.getGamepads() : [])
      .some((p) => p && [0, 1, 9].some((i) => p.buttons[i] && p.buttons[i].pressed));
    let wasDown = true;
    o.close = () => {
      if (opening !== o) return;
      opening = null;
      cancelAnimationFrame(o.frame);
      window.removeEventListener('keydown', onKey, true);
      canvas.remove();
      o.resolve();
    };
    const onKey = (e) => {
      if (['F5', 'F11', 'F12'].includes(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat && ready() && ['Enter', 'NumpadEnter', 'Space', 'Escape'].includes(e.code)) o.close();
    };
    window.addEventListener('keydown', onKey, true);
    canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); if (ready()) o.close(); });
    o.draw = (t) => {
      if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      }
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      scene(ctx, canvas.width, canvas.height, t);
    };
    const tick = () => {
      if (opening !== o) return;
      const t = (performance.now() - start) / 1000;
      o.draw(t);
      const down = pressed();
      if (t > SCENE_TIME || (down && !wasDown && ready())) { o.close(); return; }
      wasDown = down;
      o.frame = requestAnimationFrame(tick);
    };
    o.frame = requestAnimationFrame(tick);
    return o.promise;
  }

  window.FraterEntrees = ENTRANCES;
  window.FraterOuverture = {
    // The three pictures of the opening, for the trailer
    image: (c, w, h, t) => scene(c, w, h, t, true),
    play,
    ouverte: () => !!opening,
    fermer: () => { if (opening) opening.close(); },
    // For the checks and the screenshots: draws the picture of a given second.
    montrerA: (t) => { play(); cancelAnimationFrame(opening.frame); opening.draw(t); }
  };

  // The « Écrans d'ouverture » setting of the common menu (and ?nointro) also silences this scene.
  const wanted = () => (!window.SalleIntro || window.SalleIntro.enabled()) && !/[?&]nointro/.test(location.search);

  const previousGuide = Game.prototype.showFirstGuide;
  Game.prototype.showFirstGuide = function () {
    if (this.state !== 'playing' || this.isArena || seen() || !wanted()) { previousGuide.call(this); return; }
    play().then(() => {
      this.input.endFrame();
      if (this.state === 'playing') previousGuide.call(this);
    });
  };
  document.getElementById('btn-howto').addEventListener('click', () => {
    try { localStorage.removeItem(OPENING_KEY); } catch (e) { /* private mode */ }
  });

  /* ------------------------------------------------------------------ the game waits for the staging */

  const staged = () => window.SalleEntree.ouverte() || !!opening;

  const previousUpdate = Game.prototype.update;
  Game.prototype.update = function (dt) {
    if (staged()) {
      // The button that closes the card is consumed here: it does not make the hero jump.
      this.input.updateGamepadCount();
      this.input.latchPads(this.padsShared());
      this.input.endFrame();
      return;
    }
    previousUpdate.call(this, dt);
    if (this.state === 'playing' && this.boss && this.boss.activated && !this.boss.dead && !this.boss.introduced && !window.Salle.isOpen()) introduce(this);
  };

  for (const name of ['startMission', 'leaveMission']) {
    const previous = Game.prototype[name];
    Game.prototype[name] = function (...args) {
      window.SalleEntree.fermer();
      window.FraterOuverture.fermer();
      return previous.apply(this, args);
    };
  }
})();
