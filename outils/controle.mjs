#!/usr/bin/env node
/*
 * Checks for Frater Fortis in an invisible, silent Chromium (headless shell, --mute-audio):
 *  1. jump while pressed against a wall (right and left, every column, crouching too): the regression of 1.4.0
 *  2. flag (Checkpoint): revives the fallen partner once, with the hero used last
 *  3. two gamepads: pad 1 = J1, pad 2 = J2 in coop, any pad drives every menu, Start opens the Pause menu everywhere
 *  4. opening screens: intro once at launch, skippable by pad, not played again on return to the title
 *  5. pause button top left: nothing covers it, it covers no control, on desktop and phone sizes
 * Usage: node outils/controle.mjs [--only=n]   (zero console error required)
 */
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire('/home/louisrouanet/outils/arx-playwright/package.json');
const { chromium } = require('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const port = server.address().port;
const base = 'http://localhost:' + port + '/?nointro';
const baseIntro = 'http://localhost:' + port + '/';
const exe = fs.readdirSync('/home/louisrouanet/.cache/ms-playwright').filter((d) => d.startsWith('chromium_headless_shell'))[0];
const browser = await chromium.launch({ executablePath: '/home/louisrouanet/.cache/ms-playwright/' + exe + '/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--mute-audio'] });
const errors = [];
let fails = 0;
const check = (name, ok, extra) => { console.log((ok ? 'ok    ' : 'ECHEC ') + name + (extra ? ' : ' + extra : '')); if (!ok) fails++; };
const wanted = (n) => !only || only === String(n);

const newPage = async (viewport = { width: 1280, height: 720 }, opts = {}) => {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', ...opts });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  return page;
};

/* ------------------------------------------------------------------ 1. jump against a wall */
if (wanted(1)) {
  const page = await newPage();
  await page.goto(base);
  await page.waitForFunction(() => window.legioGame);
  const res = await page.evaluate(() => {
    const T = TILE_SIZE;
    const groundY = 18;
    const run = (side, wallCol, wallRows, crouch) => {
      const map = new TileMap(90, 26, 'frontier');
      for (let c = 0; c < 90; c++) for (let r = groundY; r < 26; r++) map.set(c, r, 1);
      for (let r = groundY - wallRows; r < groundY; r++) map.set(wallCol, r, 3);
      let cmd = {};
      const game = {
        map, enemies: [], boss: null, heli: null, projectiles: [], particles: [], floatingTexts: [],
        sound: { playTone() {} }, twoPlayer: false,
        input: { getPlayerInput: () => ({ left: false, right: false, up: false, down: false, jump: false, fire: false, melee: false, special: false, ...cmd }) }
      };
      const dir = side === 'right' ? 1 : -1;
      const startCol = wallCol - dir * 5;
      const p = new Player(0, 'guillaumus', startCol * T + 12, groundY * T);
      p.invuln = 0;
      const dt = 1 / 60;
      const dirKey = side === 'right' ? 'right' : 'left';
      // walk into the wall and stay pressed against it
      cmd = { [dirKey]: true };
      for (let i = 0; i < 80; i++) p.update(dt, game);
      const pressed = Math.abs(p.x - (side === 'right' ? wallCol * T - p.w * 0.45 : (wallCol + 1) * T + p.w * 0.45)) < 0.01;
      if (crouch) {
        cmd = { [dirKey]: true, down: true };
        for (let i = 0; i < 12; i++) p.update(dt, game);
        cmd = { [dirKey]: true };
        for (let i = 0; i < 6; i++) p.update(dt, game);
        return { pressed, stood: p.h === 30 && !p.isCrouching };
      }
      cmd = { [dirKey]: true, jump: true };
      p.update(dt, game);
      cmd = { [dirKey]: true };
      let top = p.y;
      for (let i = 0; i < 25; i++) { p.update(dt, game); top = Math.min(top, p.y); }
      return { pressed, jumped: top < groundY * T - 20 };
    };
    const bad = { jump: [], crouch: [] };
    let pressedAll = true;
    for (const side of ['right', 'left']) {
      for (let col = 8; col < 80; col++) {
        for (const rows of [3, 8]) {
          const r = run(side, col, rows, false);
          pressedAll = pressedAll && r.pressed;
          if (!r.jumped) bad.jump.push(side + ':' + col + ':h' + rows);
        }
        const q = run(side, col, 8, true);
        if (!q.stood) bad.crouch.push(side + ':' + col);
      }
    }
    return { pressedAll, bad, count: 2 * 72 * 2 };
  });
  check('saut contre un mur : le personnage est bien collé au mur dans les essais', res.pressedAll);
  check('saut contre un mur (droite et gauche, 72 colonnes, murs de 3 et 8 blocs) : saute à chaque fois', res.bad.jump.length === 0, res.bad.jump.length ? res.bad.jump.length + ' échecs, ex. ' + res.bad.jump.slice(0, 6).join(' ') : res.count + ' essais');
  check('se relever contre un mur après s’être baissé', res.bad.crouch.length === 0, res.bad.crouch.length ? res.bad.crouch.length + ' échecs, ex. ' + res.bad.crouch.slice(0, 6).join(' ') : '');
  await page.context().close();
}

/* ------------------------------------------------------------------ helpers for the pad, flag and layout checks */
const GUIDE = JSON.stringify({ recit: 1, campaign: 1, coop: 1, survival: 1, zone: 1, flag: 1, main: 1 });
const PAD_INIT = (guide) => {
  localStorage.setItem('salle_guide_frater-fortis-legio-invicta', guide);
  const mk = (i) => ({ id: 'Xbox 360 Controller (STANDARD GAMEPAD)', index: i, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
  window.__pads = [mk(0), mk(1)];
  window.__padCount = 0;
  navigator.getGamepads = () => (window.__padCount === 0 ? [null, null, null, null] : [...window.__pads.slice(0, window.__padCount), null, null]);
};
const padPage = async (url = base, viewport) => {
  const page = await newPage(viewport);
  await page.addInitScript(PAD_INIT, GUIDE);
  await page.goto(url);
  await page.waitForFunction(() => window.legioGame);
  return page;
};
const hold = (page, pad, n, on) => page.evaluate(({ pad, n, on }) => { window.__pads[pad].buttons[n].pressed = on; }, { pad, n, on });
const press = async (page, pad, n, ms = 110) => { await hold(page, pad, n, true); await page.waitForTimeout(ms); await hold(page, pad, n, false); await page.waitForTimeout(110); };
const axis = (page, pad, i, v) => page.evaluate(({ pad, i, v }) => { window.__pads[pad].axes[i] = v; }, { pad, i, v });
const focusId = (page) => page.evaluate(() => { const e = document.querySelector('.pad-focus'); return e ? (e.id || e.className.split(' ')[0] + ':' + e.textContent.trim().slice(0, 20)) : null; });

// Moves the focus to the n-th hero pill of a picker with the right arrow of the given pad (no blind counting).
const reach = async (page, pad, group, n) => {
  for (let i = 0; i < 40; i++) {
    const on = await page.evaluate(({ group, n }) => { const e = document.querySelector('.pad-focus'); const pills = Array.from(document.querySelectorAll('#' + group + ' .hero-pill')); return !!e && pills.indexOf(e) === n; }, { group, n });
    if (on) return true;
    await press(page, pad, 15, 100);
  }
  return false;
};

/* ------------------------------------------------------------------ 2. the flag brings the fallen partner back */
if (wanted(2)) {
  const page = await padPage();
  const r = await page.evaluate(async () => {
    const g = window.legioGame;
    const wait = (ms) => new Promise((x) => setTimeout(x, ms));
    const out = {};
    g.twoPlayer = true;
    g.p1Hero = 'guillaumus';
    g.p2Hero = 'florianus';
    g.startMission(0);
    g.enemies = [];
    const [a, b] = g.players;
    a.invuln = 999;
    const [flag1, flag2] = g.checkpoints;
    // the partner falls as Maximus (a hero taken from a cage, not the one chosen at the start)
    b.setHero('maximus');
    b.dead = true;
    b.lives = 0;
    // 1. the survivor is far from any flag: nothing happens
    a.x = flag1.x - 300; a.y = flag1.y;
    await wait(150);
    out.farDead = b.dead;
    // 2. the survivor touches the flag: the partner comes back as Maximus, at the flag, with one life
    a.x = flag1.x; a.y = flag1.y;
    await wait(250);
    out.back = !b.dead && b.heroId === 'maximus' && b.lives === 1 && Math.abs(b.x - flag1.x) < 2;
    out.where = [Math.round(b.x), Math.round(flag1.x)];
    out.banner = g.banner ? g.banner.text : '';
    out.text = g.floatingTexts.some((t) => /REVIENT/.test(t.text));
    out.recalled = flag1.recalled;
    // 3. the partner falls again and the survivor stays on the same flag: one recall per flag
    b.dead = true; b.lives = 0;
    a.x = flag1.x + 4;
    await wait(250);
    out.secondDenied = b.dead;
    // 4. another flag, partner standing when it is touched: the flag keeps its charge
    b.dead = false; b.lives = 2; b.invuln = 999;
    a.x = flag2.x; a.y = flag2.y;
    await wait(200);
    out.keptCharge = flag2.active && !flag2.recalled;
    // 5. the partner falls later: the survivor is still on the flag, so the charge is spent now
    b.dead = true; b.lives = 0;
    await wait(250);
    out.laterRecall = !b.dead && b.heroId === 'maximus' && flag2.recalled;
    // 6. both fall: game over, a flag cannot be touched by the dead
    // 7. solo: nothing to recall, nothing breaks
    g.twoPlayer = false;
    g.startMission(1);
    g.enemies = [];
    const solo = g.players[0];
    solo.invuln = 999;
    const f = g.checkpoints[0];
    solo.x = f.x; solo.y = f.y;
    await wait(250);
    out.solo = g.players.length === 1 && f.active && !f.recalled && !solo.dead && g.spawnPoint.x === f.x;
    return out;
  });
  check('drapeau : loin du drapeau, le frère tombé reste à terre', r.farDead === true);
  check('drapeau : touché par le survivant, le frère tombé revient (même héros, 1 vie, au drapeau)', r.back === true, 'x ' + r.where.join(' / '));
  check('drapeau : message clair en français', /Le drapeau ramène Maximus \(J2\) au combat/i.test(r.banner), r.banner);
  check('drapeau : texte flottant sur la scène', r.text === true);
  check('drapeau : une seule résurrection par drapeau', r.recalled === true && r.secondDenied === true);
  check('drapeau : frère encore debout, le drapeau garde son rappel', r.keptCharge === true);
  check('drapeau : le rappel gardé sert quand le frère tombe ensuite', r.laterRecall === true);
  check('drapeau : à un joueur, rien à rappeler, point de contrôle inchangé', r.solo === true);
  await page.context().close();
}

/* ------------------------------------------------------------------ 3. two gamepads */
if (wanted(3)) {
  const page = await padPage();
  await page.evaluate(() => { window.__padCount = 2; });
  await page.waitForTimeout(300);
  // menus: any pad. Pad 1 holds "down" the whole time; pad 2 still moves the focus.
  check('menu titre : premier bouton sélectionné à la manette', (await focusId(page)) === 'btn-start-1p', await focusId(page));
  await hold(page, 0, 13, true);
  await page.waitForTimeout(150);
  const afterHeld = await focusId(page);
  await press(page, 1, 13);
  check('menu titre : la manette 2 descend même si la manette 1 tient une direction', (await focusId(page)) !== afterHeld, afterHeld + ' -> ' + (await focusId(page)));
  await hold(page, 0, 13, false);
  await page.waitForTimeout(150);
  await press(page, 1, 12); // one step back: 2 lusores
  check('menu titre : la croix de la manette 2 choisit « 2 lusores »', (await focusId(page)) === 'btn-start-2p', await focusId(page));
  await press(page, 1, 0);
  await page.waitForTimeout(250);
  check('menu titre : A de la manette 2 ouvre la carte, mode deux joueurs', await page.evaluate(() => !document.getElementById('screen-campaign').classList.contains('hidden') && window.legioGame.twoPlayer === true));
  await reach(page, 0, 'p1-hero-pills', 1);
  await press(page, 0, 0);
  check('choix du frère : la manette 1 choisit le héros de J1', await page.evaluate(() => window.legioGame.p1Hero === Object.keys(HERO_DATA)[1]), await page.evaluate(() => window.legioGame.p1Hero));
  await reach(page, 1, 'p2-hero-pills', 2);
  await press(page, 1, 0);
  check('choix du frère : la manette 2 choisit le héros de J2', await page.evaluate(() => window.legioGame.p2Hero === Object.keys(HERO_DATA)[2]), await page.evaluate(() => window.legioGame.p2Hero));
  await press(page, 1, 1);
  await page.waitForTimeout(200);
  check('menu : B de la manette 2 revient au titre', await page.evaluate(() => !document.getElementById('screen-title').classList.contains('hidden')));
  // settings (selects): left and right on pad 2
  await page.evaluate(() => { document.getElementById('btn-open-settings').click(); });
  await page.waitForTimeout(250);
  const mode0 = await page.evaluate(() => document.getElementById('set-view-mode').value);
  await press(page, 1, 13); // focus on the first select
  await press(page, 1, 15);
  check('réglages : un menu déroulant se règle avec la manette 2', await page.evaluate((m) => document.getElementById('set-view-mode').value !== m, mode0));
  await page.evaluate(() => { document.getElementById('set-view-mode').value = 'auto'; document.getElementById('set-view-mode').dispatchEvent(new Event('change')); document.getElementById('btn-settings-back').click(); });

  // coop: pad 1 = J1, pad 2 = J2
  await page.evaluate(() => { const g = window.legioGame; g.twoPlayer = true; g.p1Hero = 'guillaumus'; g.p2Hero = 'florianus'; g.startMission(0); g.enemies = []; g.players.forEach((p) => { p.invuln = 999; }); });
  await page.waitForTimeout(300);
  const pos = () => page.evaluate(() => window.legioGame.players.map((p) => [Math.round(p.x), Math.round(p.y), p.vy]));
  let before = await pos();
  await axis(page, 0, 0, 1);
  await page.waitForTimeout(500);
  await axis(page, 0, 0, 0);
  await page.waitForTimeout(700);
  let after = await pos();
  check('coop : le stick de la manette 1 déplace J1 seulement', after[0][0] > before[0][0] + 20 && Math.abs(after[1][0] - before[1][0]) < 3, JSON.stringify(before.map((p) => p[0])) + ' -> ' + JSON.stringify(after.map((p) => p[0])));
  before = await pos();
  await axis(page, 1, 0, 1);
  await page.waitForTimeout(500);
  await axis(page, 1, 0, 0);
  await page.waitForTimeout(700);
  after = await pos();
  check('coop : le stick de la manette 2 déplace J2 seulement', after[1][0] > before[1][0] + 20 && Math.abs(after[0][0] - before[0][0]) < 3, JSON.stringify(before.map((p) => p[0])) + ' -> ' + JSON.stringify(after.map((p) => p[0])));
  await page.waitForTimeout(400);
  const jumpOf = async (pad) => {
    await hold(page, pad, 0, true);
    let top = [1e9, 1e9];
    for (let i = 0; i < 12; i++) { await page.waitForTimeout(30); const p = await pos(); top = top.map((t, k) => Math.min(t, p[k][1])); }
    await hold(page, pad, 0, false);
    await page.waitForTimeout(500);
    return top;
  };
  const ground = (await pos()).map((p) => p[1]);
  let top = await jumpOf(1);
  check('coop : A de la manette 2 fait sauter J2 seulement', top[1] < ground[1] - 15 && top[0] > ground[0] - 3, JSON.stringify(ground) + ' -> ' + JSON.stringify(top));
  top = await jumpOf(0);
  check('coop : A de la manette 1 fait sauter J1 seulement', top[0] < ground[0] - 15 && top[1] > ground[1] - 3, JSON.stringify(ground) + ' -> ' + JSON.stringify(top));

  // solo: every pad plays J1
  await page.evaluate(() => { const g = window.legioGame; g.twoPlayer = false; g.startMission(0); g.enemies = []; g.players.forEach((p) => { p.invuln = 999; }); });
  await page.waitForTimeout(300);
  before = await pos();
  await axis(page, 1, 0, 1);
  await page.waitForTimeout(450);
  await axis(page, 1, 0, 0);
  after = await pos();
  check('solo : la manette 2 joue aussi J1 quand il est seul', after[0][0] > before[0][0] + 20, before[0][0] + ' -> ' + after[0][0]);

  // Start (second pad) opens the common Pause menu over every screen, and closes it
  const screens = [
    ['titre', () => window.legioGame.goTitle()],
    ['carte de campagne', () => { window.legioGame.twoPlayer = true; window.legioGame.openCampaignScreen(); }],
    ['arènes versus', () => document.getElementById('btn-versus').click()],
    ['codex', () => document.getElementById('btn-open-codex').click()],
    ['réglages', () => document.getElementById('btn-open-settings').click()],
    ['mission', () => { window.legioGame.startMission(0); }],
    ['quartier général', () => { window.legioGame.startMission(0); window.legioGame.pauseGame(); }],
    ['fin de mission', () => { window.legioGame.startMission(0); window.legioGame.completeLevel(); }],
    ['match versus', () => { window.legioGame.goTitle(); window.legioGame.versus.start(); }]
  ];
  for (const [name, show] of screens) {
    await page.evaluate(show);
    await page.waitForTimeout(250);
    await press(page, 1, 9, 130);
    const opened = await page.evaluate(() => window.Salle.isOpen());
    await press(page, 0, 9, 130);
    await page.waitForTimeout(250);
    const closed = await page.evaluate(() => !window.Salle.isOpen());
    check('Start (manette) : ' + name + ' ouvre le menu Pause puis le ferme', opened && closed, 'ouvert ' + opened + ', fermé ' + closed);
  }
  await page.context().close();
}

/* ------------------------------------------------------------------ 4. opening screens */
if (wanted(4)) {
  const page = await padPage(baseIntro);
  const state = () => page.evaluate(() => ({ intro: !!document.getElementById('sj-intro'), active: window.SalleIntro && window.SalleIntro.active(), title: !document.getElementById('screen-title').classList.contains('hidden'), campaign: !document.getElementById('screen-campaign').classList.contains('hidden'), open: window.Salle.isOpen() }));
  let s = await state();
  check('intro : jouée au lancement', s.intro && s.active === true);
  check('intro : chargée avant le menu Pause', await page.evaluate(() => { const list = Array.from(document.scripts).map((x) => x.getAttribute('src')); return list.indexOf('js/intro.js') >= 0 && list.indexOf('js/intro.js') < list.indexOf('js/socle.js'); }));
  await page.evaluate(() => { window.__padCount = 1; });
  await page.waitForTimeout(700);
  await press(page, 0, 0, 200);
  await page.waitForTimeout(900);
  s = await state();
  check('intro : un bouton de manette la passe', !s.intro && s.active === false);
  check('intro : le bouton qui la passe ne valide rien dans le menu', s.title && !s.campaign && !s.open);
  // back to the title from a mission: no second intro
  await page.evaluate(() => { const g = window.legioGame; g.startMission(0); g.goTitle(); });
  await page.waitForTimeout(500);
  s = await state();
  check('intro : pas rejouée au retour au menu', !s.intro && s.title);
  // a key skips it too, and the setting turns it off
  const page2 = await newPage();
  await page2.goto(baseIntro);
  await page2.waitForFunction(() => window.legioGame);
  await page2.waitForTimeout(300);
  const played = await page2.evaluate(() => !!document.getElementById('sj-intro'));
  await page2.keyboard.press('Space');
  await page2.waitForTimeout(900);
  check('intro : une touche la passe', played && await page2.evaluate(() => !document.getElementById('sj-intro') && !window.SalleIntro.active()));
  await page2.evaluate(() => window.SalleIntro.set(false));
  await page2.reload();
  await page2.waitForFunction(() => window.legioGame);
  check('intro : le réglage « Écrans d’ouverture » la supprime', await page2.evaluate(() => !document.getElementById('sj-intro')));
  await page2.context().close();
  await page.context().close();
}

/* ------------------------------------------------------------------ 5. the pause button, top left */
if (wanted(5)) {
  const sizes = [
    ['ordinateur 1280x720', { width: 1280, height: 720 }, {}],
    ['petit ordinateur 1024x600', { width: 1024, height: 600 }, {}],
    ['téléphone couché 844x390', { width: 844, height: 390 }, { hasTouch: true, isMobile: true }],
    ['téléphone debout 390x844', { width: 390, height: 844 }, { hasTouch: true, isMobile: true }],
    ['petit téléphone 360x640', { width: 360, height: 640 }, { hasTouch: true, isMobile: true }]
  ];
  const scenes = [
    ['titre', () => window.legioGame.goTitle()],
    ['carte', () => { window.legioGame.twoPlayer = true; window.legioGame.openCampaignScreen(); }],
    ['versus (préparation)', () => document.getElementById('btn-versus').click()],
    ['codex', () => document.getElementById('btn-open-codex').click()],
    ['réglages', () => document.getElementById('btn-open-settings').click()],
    ['mission solo', () => { window.legioGame.twoPlayer = false; window.legioGame.startMission(0); }],
    ['mission coop', () => { window.legioGame.twoPlayer = true; window.legioGame.startMission(1); }],
    ['quartier général', () => { window.legioGame.startMission(0); window.legioGame.pauseGame(); }],
    ['fin de mission', () => { window.legioGame.startMission(0); window.legioGame.completeLevel(); }],
    ['match versus', () => { window.legioGame.goTitle(); window.legioGame.versus.start(); }]
  ];
  for (const [label, viewport, opts] of sizes) {
    const page = await newPage(viewport, opts);
    await page.addInitScript(PAD_INIT, GUIDE);
    await page.goto(base);
    await page.waitForFunction(() => window.legioGame);
    const problems = [];
    for (const [name, show] of scenes) {
      await page.evaluate(show);
      await page.waitForTimeout(350);
      const r = await page.evaluate(() => {
        const g = window.legioGame;
        const fab = document.querySelector('.sj-fab');
        const box = fab.getBoundingClientRect();
        const visible = box.width > 0 && getComputedStyle(fab).visibility !== 'hidden' && box.left >= 0 && box.top >= 0;
        const covered = [[3, 3], [box.width - 3, 3], [3, box.height - 3], [box.width - 3, box.height - 3], [box.width / 2, box.height / 2]]
          .some(([dx, dy]) => { const el = document.elementFromPoint(box.left + dx, box.top + dy); return !(el && fab.contains(el)); });
        const hit = (a) => a.x < box.right && a.x + a.w > box.left && a.y < box.bottom && a.y + a.h > box.top;
        const overlaps = Array.from(document.querySelectorAll('button, select, input, a, .level-card, .t-btn, .hero-pill'))
          .filter((e) => e !== fab && !fab.contains(e) && !e.closest('.sj-veil'))
          .filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden' && hit({ x: b.left, y: b.top, w: b.width, h: b.height }); })
          .map((e) => e.id || e.className || e.tagName);
        // what the canvas draws in the top-left area
        const canvasBoxes = [];
        const w = g.canvas.width;
        if (g.state === 'playing') {
          canvasBoxes.push({ n: 'bandeau de mission', x: g.hudLeft, y: g.hudTop, w: 260, h: 32 });
          const c = g.hudCards();
          canvasBoxes.push({ n: 'cartes des joueurs', x: 12, y: c.y, w: g.players.length * (c.w + 10) - 10, h: c.h });
        }
        if (g.state === 'versus') {
          const pw = Math.min(300, w - 24);
          canvasBoxes.push({ n: 'tableau du match', x: (w - pw) / 2, y: g.versus.top, w: pw, h: 46 });
        }
        const canvasOverlaps = canvasBoxes.filter(hit).map((b) => b.n);
        return { visible, covered, overlaps, canvasOverlaps, open: window.Salle.isOpen() };
      });
      if (!r.visible) problems.push(name + ' : bouton absent ou hors écran');
      if (r.covered) problems.push(name + ' : bouton recouvert');
      if (r.overlaps.length) problems.push(name + ' : recouvre ' + r.overlaps.join(', '));
      if (r.canvasOverlaps.length) problems.push(name + ' : recouvre ' + r.canvasOverlaps.join(', '));
    }
    check('bouton pause en haut à gauche (' + label + ') : visible, jamais recouvert, ne cache rien', problems.length === 0, problems.join(' ; '));
    // it opens the Pause menu
    await page.evaluate(() => window.legioGame.goTitle());
    await page.waitForTimeout(200);
    await page.click('.sj-fab');
    await page.waitForTimeout(250);
    check('bouton pause (' + label + ') : ouvre le menu Pause', await page.evaluate(() => window.Salle.isOpen()));
    await page.context().close();
  }
}

await browser.close();
server.close();
console.log(errors.length ? 'ERREURS CONSOLE :\n' + errors.join('\n') : 'ok    aucune erreur de console');
if (errors.length) fails++;
console.log(fails ? fails + ' échec(s)' : 'tout est vert');
process.exit(fails ? 1 : 0);
