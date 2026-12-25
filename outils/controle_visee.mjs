#!/usr/bin/env node
/*
 * Checks for the aim up and down of Frater Fortis 1.5.0, in an invisible, silent Chromium (headless shell, --mute-audio):
 *  1. the aim itself (Player.updateAim, fake world, every frame computed): walking and aiming, standing and aiming,
 *     crouch, jump key held, air, platform, right stick
 *  2. every hero: the shot leaves along the aim, specials too (grenades, orbs, rail volley)
 *  3. the shot reaches a target above and below (real Projectile.update), and a level shot does not (negative control)
 *  4. the real game: keyboard (J1 R/V, J2 I/N), gamepad (left stick, right stick, d-pad up = jump only), touch (corners of the cross),
 *     real enemies hit above and below while the hero walks
 *  5. versus: the AI aims up or down on its own, a whole match runs without error; deflected vertical shots go back
 *  6. screens: controls on the title, Pause, codex, guide bubbles; touch cross of 8 buttons, nothing overlapping
 * Usage: node outils/controle_visee.mjs [--only=n]   (zero console error required)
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
const exe = fs.readdirSync('/home/louisrouanet/.cache/ms-playwright').filter((d) => d.startsWith('chromium_headless_shell'))[0];
const browser = await chromium.launch({ executablePath: '/home/louisrouanet/.cache/ms-playwright/' + exe + '/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--mute-audio'] });
const errors = [];
let fails = 0;
const check = (name, ok, extra) => { console.log((ok ? 'ok    ' : 'ECHEC ') + name + (extra ? ' : ' + extra : '')); if (!ok) fails++; };
const wanted = (n) => !only || only === String(n);

const GUIDE = JSON.stringify({ recit: 1, campaign: 1, coop: 1, survival: 1, zone: 1, flag: 1, main: 1 });
const PAD_INIT = (guide) => {
  localStorage.setItem('salle_guide_frater-fortis-legio-invicta', guide);
  const mk = (i) => ({ id: 'Xbox 360 Controller (STANDARD GAMEPAD)', index: i, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
  window.__pads = [mk(0), mk(1)];
  window.__padCount = 0;
  navigator.getGamepads = () => (window.__padCount === 0 ? [null, null, null, null] : [...window.__pads.slice(0, window.__padCount), null, null]);
};
const newPage = async (viewport = { width: 1280, height: 720 }) => {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.addInitScript(PAD_INIT, GUIDE);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(base);
  await page.waitForFunction(() => window.legioGame);
  return page;
};

/* In-page helpers shared by checks 1 to 3: a fake world with real Player, Projectile and TileMap. */
const WORLD = () => {
  const T = TILE_SIZE;
  const groundY = 18;
  window.__world = (opts = {}) => {
    const map = new TileMap(90, 26, 'frontier');
    for (let c = 0; c < 90; c++) for (let r = groundY; r < 26; r++) map.set(c, r, 1);
    if (opts.platform) for (let c = 30; c < 40; c++) map.set(c, 14, 5);
    let cmd = {};
    const game = {
      map, enemies: opts.enemies || [], boss: null, heli: null, projectiles: [], particles: [], floatingTexts: [], kills: 0,
      sound: { playTone() {}, sfxShoot() {}, sfxMelee() {}, sfxExplosion() {}, sfxRescue() {}, sfxHurt() {} }, twoPlayer: false,
      cages: [], props: [], pending: [],
      addShake() {}, spawnDebris() {}, triggerHitStop() {}, triggerExplosion() {}, blastPlayers() {},
      schedule(delay, fn) { this.pending.push({ delay, fn }); },
      input: { getPlayerInput: () => ({ left: false, right: false, up: false, down: false, jump: false, fire: false, melee: false, special: false, aimUp: false, aimDown: false, aimX: 0, aimY: 0, ...cmd }) }
    };
    const p = new Player(0, opts.hero || 'seneca', (opts.col || 20) * T, (opts.row ?? groundY) * T);
    p.invuln = 0;
    p.onGround = opts.row === undefined || opts.row === groundY;
    return {
      game, p, T, groundY,
      set(c) { cmd = c; },
      step(n = 1, dt = 1 / 60) {
        for (let i = 0; i < n; i++) {
          p.update(dt, game);
          for (const s of game.projectiles) if (!s.dead) s.update(dt, game);
          for (const q of game.pending) q.delay -= dt;
          for (const q of game.pending.filter((x) => x.delay <= 0)) q.fn();
          game.pending = game.pending.filter((x) => x.delay > 0);
        }
      },
      // direction of the first player shot fired by `cmd`
      shoot(c, settle = 0) {
        cmd = c;
        this.step(settle);
        const before = game.projectiles.length;
        cmd = { ...c, fire: true };
        p.fireTimer = 0;
        p.update(1 / 60, game);
        cmd = { ...c };
        const shot = game.projectiles[before];
        return shot ? { vx: shot.vx, vy: shot.vy, x: shot.x, y: shot.y, n: game.projectiles.length - before } : null;
      }
    };
  };
};
const near = (a, b, e = 1) => Math.abs(a - b) <= e;

/* ------------------------------------------------------------------ 1. the aim, frame by frame */
if (wanted(1)) {
  const page = await newPage();
  await page.evaluate(WORLD);
  const r = await page.evaluate(() => {
    const out = {};
    const R = Math.SQRT1_2;
    const diag = (s) => s && Math.abs(Math.abs(s.vx) - Math.abs(s.vy)) < 2 && Math.abs(s.vx) > 100;
    // a. level shot, nothing changed
    let w = window.__world();
    out.level = w.shoot({ right: true }, 5);
    // b. walking right + aim up: moves AND shoots up-right
    w = window.__world();
    w.set({ right: true, aimUp: true });
    const x0 = w.p.x;
    w.step(30);
    out.walked = w.p.x - x0;
    out.walkUp = w.shoot({ right: true, aimUp: true });
    // c. walking left + aim up
    w = window.__world();
    out.walkUpLeft = w.shoot({ left: true, aimUp: true }, 10);
    // d. standing still + aim up: straight up
    w = window.__world();
    out.standUp = w.shoot({ aimUp: true }, 5);
    // e. walking + aim down on solid ground: diagonal down; standing: still diagonal (a straight shot would dig the floor)
    w = window.__world();
    out.walkDown = w.shoot({ right: true, aimDown: true }, 10);
    w = window.__world();
    out.standDownSolid = w.shoot({ aimDown: true }, 5);
    // f. standing on a one-way platform: straight down is allowed
    w = window.__world({ platform: true, col: 34, row: 14 });
    w.step(3);
    out.onPlatform = w.p.onGround && w.p.y === 14 * w.T;
    out.standDownPlatform = w.shoot({ aimDown: true }, 3);
    // g. in the air: holding "down" aims down (straight when still, diagonal when walking)
    w = window.__world({ row: 8 });
    w.step(2);
    out.airDown = w.shoot({ down: true }, 0);
    out.airWasInAir = !w.p.onGround;
    w = window.__world({ row: 8 });
    out.airWalkDown = w.shoot({ down: true, right: true }, 1);
    // h. crouching on the ground (down held): level shot as before
    w = window.__world();
    out.crouch = w.shoot({ down: true }, 10);
    out.crouched = w.p.isCrouching;
    // i. jump key held ("up") never aims; neither does a held jump in the air
    w = window.__world();
    out.jumpKey = w.shoot({ up: true, jump: true, right: true }, 3);
    // j. aim up and aim down together cancel
    w = window.__world();
    out.both = w.shoot({ aimUp: true, aimDown: true, right: true }, 3);
    // k. right stick: straight up while walking, diagonal, turning back
    w = window.__world();
    out.stickUpWalking = w.shoot({ right: true, aimX: 0, aimY: -1 }, 5);
    out.stickWalked = w.p.vx > 100;
    w = window.__world();
    out.stickDiag = w.shoot({ aimX: 1, aimY: -1 }, 2);
    w = window.__world();
    out.stickBack = w.shoot({ aimX: -1, aimY: 0 }, 2);
    out.stickFaces = w.p.facing;
    w = window.__world();
    out.stickWeak = w.shoot({ aimX: 0.3, aimY: -0.3 }, 2);
    // l. the hero faces the way it walks: the sprite angle is 0 (level), -45 degrees up-right, +90 straight down
    w = window.__world();
    w.shoot({ right: true, aimUp: true }, 5);
    out.angleUp = w.p.aimAngle;
    w = window.__world({ row: 8 });
    w.shoot({ down: true }, 1);
    out.angleDown = w.p.aimAngle;
    w = window.__world();
    w.shoot({ left: true }, 5);
    out.angleLevel = w.p.aimAngle;
    out.R = R;
    out.diagOk = { walkUp: diag(out.walkUp), walkDown: diag(out.walkDown) };
    return out;
  });
  check('visée : tir à plat inchangé (droite, sans touche de visée)', r.level && r.level.vx === 820 && r.level.vy === 0, JSON.stringify(r.level));
  check('visée : en marchant, le héros avance bien tout en visant', r.walked > 40, Math.round(r.walked) + ' px en 30 images');
  check('visée : marche vers la droite + haut : tir en diagonale haut-droite à 45 degrés', r.walkUp && r.walkUp.vx > 0 && r.walkUp.vy < 0 && near(r.walkUp.vx, -r.walkUp.vy, 1), JSON.stringify(r.walkUp));
  check('visée : marche vers la gauche + haut : diagonale haut-gauche', r.walkUpLeft && r.walkUpLeft.vx < 0 && r.walkUpLeft.vy < 0 && near(-r.walkUpLeft.vx, -r.walkUpLeft.vy, 1), JSON.stringify(r.walkUpLeft));
  check('visée : à l’arrêt + haut : tir droit vers le haut', r.standUp && near(r.standUp.vx, 0, 0.01) && r.standUp.vy === -820, JSON.stringify(r.standUp));
  check('visée : marche + bas au sol : diagonale vers le bas', r.walkDown && r.walkDown.vx > 0 && r.walkDown.vy > 0 && near(r.walkDown.vx, r.walkDown.vy, 1), JSON.stringify(r.walkDown));
  check('visée : à l’arrêt + bas sur sol plein : diagonale (pas de tir qui creuse sous les pieds)', r.standDownSolid && r.standDownSolid.vx > 0 && r.standDownSolid.vy > 0, JSON.stringify(r.standDownSolid));
  check('visée : sur une plateforme, le tir droit vers le bas est permis', r.onPlatform && r.standDownPlatform && near(r.standDownPlatform.vx, 0, 0.01) && r.standDownPlatform.vy === 820, JSON.stringify(r.standDownPlatform));
  check('visée : en l’air, la touche du bas vise droit vers le bas', r.airWasInAir && r.airDown && near(r.airDown.vx, 0, 0.01) && r.airDown.vy === 820, JSON.stringify(r.airDown));
  check('visée : en l’air en marchant + bas : diagonale vers le bas', r.airWalkDown && r.airWalkDown.vx > 0 && r.airWalkDown.vy > 0, JSON.stringify(r.airWalkDown));
  check('visée : baissé au sol (touche du bas), le tir reste à plat', r.crouched && r.crouch && r.crouch.vy === 0 && r.crouch.vx === 820, JSON.stringify(r.crouch));
  check('visée : la touche de saut tenue ne fait jamais viser en haut', r.jumpKey && r.jumpKey.vy === 0 && r.jumpKey.vx === 820, JSON.stringify(r.jumpKey));
  check('visée : haut et bas ensemble s’annulent (tir à plat)', r.both && r.both.vy === 0, JSON.stringify(r.both));
  check('visée : stick droit haut pendant la marche : tir droit vers le haut, le héros avance', r.stickUpWalking && near(r.stickUpWalking.vx, 0, 0.01) && r.stickUpWalking.vy === -820 && r.stickWalked, JSON.stringify(r.stickUpWalking));
  check('visée : stick droit en diagonale (8 directions)', r.stickDiag && r.stickDiag.vx > 0 && near(r.stickDiag.vx, -r.stickDiag.vy, 1), JSON.stringify(r.stickDiag));
  check('visée : stick droit vers l’arrière : le héros se retourne et tire de ce côté', r.stickBack && r.stickBack.vx < 0 && r.stickFaces === -1, JSON.stringify(r.stickBack));
  check('visée : stick droit sous la zone morte : ignoré', r.stickWeak && r.stickWeak.vy === 0 && r.stickWeak.vx === 820, JSON.stringify(r.stickWeak));
  check('visée : angle du bras (dessin) : 0 à plat, -45 degrés en haut, +90 degrés droit en bas', r.angleLevel === 0 && near(r.angleUp, -Math.PI / 4, 0.001) && near(r.angleDown, Math.PI / 2, 0.001), [r.angleLevel, r.angleUp, r.angleDown].map((x) => +x.toFixed(3)).join(' / '));
  await page.context().close();
}

/* ------------------------------------------------------------------ 2. every hero and special */
if (wanted(2)) {
  const page = await newPage();
  await page.evaluate(WORLD);
  const r = await page.evaluate(() => {
    const out = { weapons: {}, levelSame: {}, specials: {} };
    for (const id of Object.keys(HERO_DATA)) {
      // weapon: up-right while walking, then level; every projectile of the volley goes up
      let w = window.__world({ hero: id });
      w.set({ right: true, aimUp: true });
      w.step(8);
      const before = w.game.projectiles.length;
      w.p.fireTimer = 0;
      w.set({ right: true, aimUp: true, fire: true });
      w.p.update(1 / 60, w.game);
      const shots = w.game.projectiles.slice(before);
      out.weapons[id] = { n: shots.length, up: shots.every((s) => s.vy < 0), right: shots.every((s) => s.vx > 0), vy: shots.map((s) => Math.round(s.vy)) };
      // level: every shot goes forward (vx sign), as before 1.5.0
      w = window.__world({ hero: id });
      w.set({ right: true });
      w.step(8);
      const b2 = w.game.projectiles.length;
      w.p.fireTimer = 0;
      w.set({ right: true, fire: true });
      w.p.update(1 / 60, w.game);
      const lv = w.game.projectiles.slice(b2);
      out.levelSame[id] = lv.length === shots.length && lv.every((s) => s.vx > 0 && Math.abs(s.vy) <= 140 + 1);
      // special aimed up while walking
      w = window.__world({ hero: id, row: 18 });
      w.set({ right: true, aimUp: true });
      w.step(8);
      const b3 = w.game.projectiles.length;
      const ammo = w.p.specialAmmo;
      w.set({ right: true, aimUp: true, special: true });
      w.p.update(1 / 60, w.game);
      w.set({ right: true, aimUp: true });
      // launch velocities, read before gravity or homing bend them
      const launch = w.game.projectiles.slice(b3).map((s) => ({ vx: s.vx, vy: s.vy }));
      w.step(40);
      const sp = w.game.projectiles.slice(b3);
      out.specials[id] = { n: sp.length, used: w.p.specialAmmo === ammo - 1, firstVy: launch.slice(0, 7).map((s) => Math.round(s.vy)), anyUp: launch.some((s) => s.vy < -100), allUp: launch.length > 0 && launch.every((s) => s.vy < 0) };
    }
    return out;
  });
  for (const [id, v] of Object.entries(r.weapons)) check('arme de ' + id + ' : marche + haut, toute la salve part vers le haut et l’avant', v.n >= 1 && v.up && v.right, v.n + ' projectile(s), vy ' + v.vy.join(','));
  check('armes : à plat, chaque héros tire comme avant (vers l’avant, mêmes écarts)', Object.values(r.levelSame).every(Boolean), JSON.stringify(r.levelSame));
  // Specials that follow the aim: the lobbed ones, the orbs and the rail volley. The sky and blast ones keep their own geometry.
  for (const id of ['florianus', 'super_marius', 'luigus', 'seneca']) {
    const sp = r.specials[id];
    check('spécial de ' + id + ' visé en haut en marchant : tous les tirs partent vers le haut', sp.used && sp.n >= 3 && sp.allUp, sp.n + ' projectile(s), vy au départ ' + sp.firstVy.join(','));
  }
  for (const id of ['emilius', 'guillaumus', 'ludovicus', 'maximus']) {
    const sp = r.specials[id];
    check('spécial de ' + id + ' (frappe du ciel ou onde autour de lui) : inchangé, il part quand même', sp.used && (id === 'maximus' || sp.n >= 1), sp.n + ' projectile(s)');
  }
  await page.context().close();
}

/* ------------------------------------------------------------------ 3. targets above and below are reached */
if (wanted(3)) {
  const page = await newPage();
  await page.evaluate(WORLD);
  const r = await page.evaluate(() => {
    const out = {};
    const target = (x, y) => ({ x, y, type: 'grunt', dead: false, facing: -1, hits: 0, takeDamage(d) { this.hits++; } });
    // fire at the moment the hero stands at (px,py) after walking, then let the shot fly 1 second
    const trial = (hero, cmd, place, moving = true) => {
      const t = target(0, 0);
      const w = window.__world({ hero, enemies: [t], row: place.row });
      w.set(cmd);
      w.step(place.settle || 12);
      const p = w.p;
      // position the target on the shot line, d px away from the muzzle along the expected direction
      const dir = place.dir;
      const gx = p.x + dir[0] * 14;
      const gy = p.y - 17 + dir[1] * 14;
      t.x = gx + dir[0] * place.d;
      t.y = gy + dir[1] * place.d + 14;   // the target is hit between y - 28 and y + 4: its middle is 14 above y
      w.p.fireTimer = 0;
      w.set({ ...cmd, fire: true });
      w.p.update(1 / 60, w.game);
      w.set({ ...cmd, left: false, right: false, fire: false });
      const walkedWhileFiring = moving ? p.vx !== 0 : true;
      w.step(70);
      return { hits: t.hits, walkedWhileFiring, at: [Math.round(t.x), Math.round(t.y)] };
    };
    const R = Math.SQRT1_2;
    out.up45 = trial('seneca', { right: true, aimUp: true }, { dir: [R, -R], d: 150, row: 18 });
    out.down45 = trial('seneca', { right: true, aimDown: true }, { dir: [R, R], d: 40, row: 12 });
    out.upLeft45 = trial('seneca', { left: true, aimUp: true }, { dir: [-R, -R], d: 150, row: 18 });
    out.straightUp = trial('seneca', { aimUp: true }, { dir: [0, -1], d: 150, row: 18 }, false);
    out.straightDownAir = trial('seneca', { down: true }, { dir: [0, 1], d: 60, row: 8, settle: 1 }, false);
    // rifle, the common weapon (with scatter), same geometry
    out.rifleUp45 = trial('guillaumus', { right: true, aimUp: true }, { dir: [R, -R], d: 120, row: 18 });
    // negative controls: the same target without aiming (level shot) is not reached
    const miss = (cmd, place) => trial('seneca', cmd, { ...place });
    out.levelMissUp = miss({ right: true }, { dir: [R, -R], d: 150, row: 18 });
    out.levelMissDown = miss({ right: true }, { dir: [R, R], d: 40, row: 12 });
    return out;
  });
  check('cible au-dessus : tir diagonal haut-droite en marchant touche', r.up45.hits === 1 && r.up45.walkedWhileFiring, JSON.stringify(r.up45));
  check('cible au-dessous : tir diagonal bas-droite en marchant touche', r.down45.hits === 1, JSON.stringify(r.down45));
  check('cible au-dessus à gauche : diagonale haut-gauche touche', r.upLeft45.hits === 1, JSON.stringify(r.upLeft45));
  check('cible juste au-dessus : tir droit vers le haut à l’arrêt touche', r.straightUp.hits === 1, JSON.stringify(r.straightUp));
  check('cible juste au-dessous : tir droit vers le bas en l’air touche', r.straightDownAir.hits === 1, JSON.stringify(r.straightDownAir));
  check('cible au-dessus avec le fusil de base (dispersion) : touche', r.rifleUp45.hits >= 1, JSON.stringify(r.rifleUp45));
  check('contrôle négatif : la même cible en haut n’est pas touchée par un tir à plat', r.levelMissUp.hits === 0, JSON.stringify(r.levelMissUp));
  check('contrôle négatif : la même cible en bas n’est pas touchée par un tir à plat', r.levelMissDown.hits === 0, JSON.stringify(r.levelMissDown));
  await page.context().close();
}

/* ------------------------------------------------------------------ 4. the real game: keyboard, gamepad, touch */
if (wanted(4)) {
  // hooks: every player shot is recorded once, as first seen
  const HOOK = () => {
    const g = window.legioGame;
    window.__seen = new WeakSet();
    window.__shots = [];
    const tick = () => {
      for (const s of g.projectiles) {
        if (s.owner === 'player' && !window.__seen.has(s)) { window.__seen.add(s); window.__shots.push({ vx: s.vx, vy: s.vy, x: s.x, y: s.y }); }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const start = async (page, { two = false, hero = 'seneca', hero2 = 'seneca' } = {}) => {
    await page.evaluate(({ two, hero, hero2 }) => {
      const g = window.legioGame;
      g.twoPlayer = two; g.p1Hero = hero; g.p2Hero = hero2;
      g.startMission(0);
      g.enemies = [];
      g.props = [];   // barrels would blow up and hurt the test enemies
      g.cages = [];
      g.boss = null;
      g.players.forEach((p) => { p.invuln = 99999; p.lives = 99; });
      // clear the sky above the start so nothing but the test targets matters
      const m = g.map;
      for (let c = 0; c < 60; c++) for (let r = 0; r < g.groundY; r++) if (m.get(c, r) !== 0) m.set(c, r, 0);
      for (const p of g.players) { p.x = 120 + p.index * 60; p.y = g.groundY * TILE_SIZE; p.vx = 0; p.vy = 0; }
      window.__shots = [];
    }, { two, hero, hero2 });
    await page.waitForTimeout(150);
  };
  const shots = (page) => page.evaluate(() => { const s = window.__shots; window.__shots = []; return s; });
  const pos = (page, i = 0) => page.evaluate((i) => Math.round(window.legioGame.players[i].x), i);
  const dirOf = (s) => ({ up: s.vy < -1, down: s.vy > 1, right: s.vx > 1, left: s.vx < -1, ratio: Math.abs(s.vy) / Math.max(1, Math.abs(s.vx)) });

  const page = await newPage();
  await page.evaluate(HOOK);
  await start(page);

  // keyboard J1: D + R + F : walks and shoots up-right
  let x0 = await pos(page);
  await page.keyboard.down('KeyD'); await page.keyboard.down('KeyR'); await page.keyboard.down('KeyF');
  await page.waitForTimeout(450);
  await page.keyboard.up('KeyF'); await page.keyboard.up('KeyR'); await page.keyboard.up('KeyD');
  let sh = await shots(page);
  let x1 = await pos(page);
  check('clavier J1 : D + R + F, le héros avance et le tir part en diagonale haut-droite', x1 > x0 + 30 && sh.length >= 2 && sh.every((s) => dirOf(s).up && dirOf(s).right && Math.abs(dirOf(s).ratio - 1) < 0.05), 'avancée ' + (x1 - x0) + ' px, ' + sh.length + ' tirs, ex. ' + JSON.stringify(sh[0]));
  // Q (left) + V + F on the ground
  await start(page);
  await page.keyboard.down('KeyQ'); await page.keyboard.down('KeyV'); await page.keyboard.down('KeyF');
  await page.waitForTimeout(350);
  await page.keyboard.up('KeyF'); await page.keyboard.up('KeyV'); await page.keyboard.up('KeyQ');
  sh = await shots(page);
  check('clavier J1 : Q + V + F, diagonale bas-gauche', sh.length >= 1 && sh.every((s) => dirOf(s).down && dirOf(s).left), JSON.stringify(sh[0]));
  // R + F standing: straight up; then V + F in the air: straight down
  await start(page);
  await page.keyboard.down('KeyR'); await page.keyboard.down('KeyF');
  await page.waitForTimeout(300);
  await page.keyboard.up('KeyF'); await page.keyboard.up('KeyR');
  sh = await shots(page);
  check('clavier J1 : R + F à l’arrêt, tir droit vers le haut', sh.length >= 1 && sh.every((s) => dirOf(s).up && !dirOf(s).right && !dirOf(s).left), JSON.stringify(sh[0]));
  // jump key held with fire: stays level; jump still works (hero leaves the ground)
  await start(page);
  await page.keyboard.down('KeyZ'); await page.keyboard.down('KeyF');
  await page.waitForTimeout(100);
  const airborne = await page.evaluate(() => !window.legioGame.players[0].onGround);
  await page.waitForTimeout(250);
  await page.keyboard.up('KeyF'); await page.keyboard.up('KeyZ');
  sh = await shots(page);
  check('clavier J1 : Z (saut) + F, le héros saute et le tir reste à plat', airborne && sh.length >= 1 && sh.every((s) => s.vy === 0 && s.vx > 0), 'en l’air ' + airborne + ', ' + JSON.stringify(sh[0]));
  // jump then V in the air straight down via S (down) : the S key held in the air aims down, on the ground it crouches
  await start(page);
  await page.keyboard.press('KeyZ');
  await page.waitForTimeout(120);
  await page.keyboard.down('KeyS'); await page.keyboard.down('KeyF');
  await page.waitForTimeout(150);
  await page.keyboard.up('KeyF'); await page.keyboard.up('KeyS');
  sh = await shots(page);
  check('clavier J1 : saut puis S + F en l’air, le tir part vers le bas', sh.length >= 1 && sh.some((s) => dirOf(s).down && !dirOf(s).right), JSON.stringify(sh[0]));
  await page.waitForTimeout(900);
  // S on the ground still crouches
  await start(page);
  await page.keyboard.down('KeyS');
  await page.waitForTimeout(200);
  const crouching = await page.evaluate(() => window.legioGame.players[0].isCrouching);
  await page.keyboard.up('KeyS');
  check('clavier J1 : S au sol fait toujours baisser le héros', crouching === true);

  // layout presets: QWERTY and solo arrows keep R and V
  for (const preset of ['qwerty', 'solo_arrows']) {
    await page.evaluate((preset) => { window.legioGame.input.keyPreset = preset; }, preset);
    await start(page);
    const keyRight = preset === 'qwerty' ? 'KeyD' : 'ArrowRight';
    await page.keyboard.down(keyRight); await page.keyboard.down('KeyR'); await page.keyboard.down('KeyF');
    await page.waitForTimeout(350);
    await page.keyboard.up('KeyF'); await page.keyboard.up('KeyR'); await page.keyboard.up(keyRight);
    sh = await shots(page);
    check('clavier (' + preset + ') : marche + R + F, diagonale haut-droite', sh.length >= 1 && sh.every((s) => dirOf(s).up && dirOf(s).right), JSON.stringify(sh[0]));
  }
  await page.evaluate(() => { window.legioGame.input.keyPreset = 'azerty'; });

  // two players: J2 with arrows + I + K, J1 untouched
  await start(page, { two: true });
  const p1x = await pos(page, 0);
  x0 = await pos(page, 1);
  await page.keyboard.down('ArrowRight'); await page.keyboard.down('KeyI'); await page.keyboard.down('KeyK');
  await page.waitForTimeout(400);
  await page.keyboard.up('KeyK'); await page.keyboard.up('KeyI'); await page.keyboard.up('ArrowRight');
  sh = await shots(page);
  check('clavier J2 : flèche droite + I + K : J2 avance et tire en diagonale haut-droite, J1 ne bouge pas', (await pos(page, 1)) > x0 + 30 && Math.abs((await pos(page, 0)) - p1x) < 3 && sh.length >= 1 && sh.every((s) => dirOf(s).up && dirOf(s).right), JSON.stringify(sh[0]));
  // The weapon is still cooling down from the burst above (up to 0.35 s): hold the keys until the next shot, not a fixed time
  const before = await page.evaluate(() => window.__shots.length);
  await page.keyboard.down('KeyN'); await page.keyboard.down('ArrowLeft'); await page.keyboard.down('KeyK');
  await page.waitForFunction((n) => window.__shots.length > n, before, { timeout: 3000 }).catch(() => {});
  await page.keyboard.up('KeyK'); await page.keyboard.up('ArrowLeft'); await page.keyboard.up('KeyN');
  sh = await shots(page);
  check('clavier J2 : flèche gauche + N + K, diagonale bas-gauche', sh.length >= 1 && sh.every((s) => dirOf(s).down && dirOf(s).left), JSON.stringify(sh[0]));
  await page.context().close();

  // gamepad: 1 pad, solo
  const pad = await newPage();
  await pad.evaluate(HOOK);
  await pad.evaluate(() => { window.__padCount = 1; });
  await start(pad);
  const setPad = (page, axes, buttons) => page.evaluate(({ axes, buttons }) => { const p = window.__pads[0]; p.axes = axes; p.buttons.forEach((b, i) => { b.pressed = buttons.includes(i); }); }, { axes, buttons });
  x0 = await pos(pad);
  await setPad(pad, [1, -1, 0, 0], [2]);
  await pad.waitForTimeout(450);
  await setPad(pad, [0, 0, 0, 0], []);
  sh = await shots(pad);
  check('manette : stick gauche haut-droite + X : avance et tire en diagonale haut-droite', (await pos(pad)) > x0 + 30 && sh.length >= 1 && sh.every((s) => dirOf(s).up && dirOf(s).right && Math.abs(dirOf(s).ratio - 1) < 0.05), JSON.stringify(sh[0]));
  await start(pad);
  x0 = await pos(pad);
  await setPad(pad, [1, 0, 0, -1], [7]);
  await pad.waitForTimeout(450);
  await setPad(pad, [0, 0, 0, 0], []);
  sh = await shots(pad);
  check('manette : stick gauche à droite + stick droit en haut + RT : avance et tire droit vers le haut', (await pos(pad)) > x0 + 30 && sh.length >= 1 && sh.every((s) => dirOf(s).up && !dirOf(s).right && !dirOf(s).left), JSON.stringify(sh[0]));
  await start(pad);
  await setPad(pad, [0, 0, 0.8, 0.8], [2]);
  await pad.waitForTimeout(300);
  await setPad(pad, [0, 0, 0, 0], []);
  sh = await shots(pad);
  check('manette : stick droit en bas à droite : diagonale bas-droite', sh.length >= 1 && sh.every((s) => dirOf(s).down && dirOf(s).right), JSON.stringify(sh[0]));
  await start(pad);
  await setPad(pad, [0, 0, 0, 0], [12, 2]);
  await pad.waitForTimeout(120);
  const jumped = await pad.evaluate(() => !window.legioGame.players[0].onGround);
  await pad.waitForTimeout(200);
  await setPad(pad, [0, 0, 0, 0], []);
  sh = await shots(pad);
  check('manette : croix haut + X : saute et tire à plat (la croix haut ne vise pas)', jumped && sh.length >= 1 && sh.every((s) => s.vy === 0 && s.vx > 0), 'saut ' + jumped + ', ' + JSON.stringify(sh[0]));
  await start(pad);
  await setPad(pad, [0, 0.9, 0, 0], [2]);
  await pad.waitForTimeout(250);
  await setPad(pad, [0, 0, 0, 0], []);
  sh = await shots(pad);
  check('manette : stick gauche en bas au sol : se baisse et tire à plat', sh.length >= 1 && sh.every((s) => s.vy === 0), JSON.stringify(sh[0]));
  // two pads in coop: pad 2 aims for J2 only
  await pad.evaluate(() => { window.__padCount = 2; });
  await start(pad, { two: true });
  const q1 = await pos(pad, 0);
  await pad.evaluate(() => { const p = window.__pads[1]; p.axes = [1, -1, 0, 0]; p.buttons[2].pressed = true; });
  await pad.waitForTimeout(400);
  await pad.evaluate(() => { const p = window.__pads[1]; p.axes = [0, 0, 0, 0]; p.buttons[2].pressed = false; });
  sh = await shots(pad);
  check('manette 2 en coop : vise et tire pour J2 seulement', Math.abs((await pos(pad, 0)) - q1) < 3 && sh.length >= 1 && sh.every((s) => dirOf(s).up && dirOf(s).right), JSON.stringify(sh[0]));
  await pad.context().close();

  // touch: corners of the cross and the up arrow
  const touch = await newPage({ width: 844, height: 390 });
  await touch.evaluate(HOOK);
  await touch.evaluate(() => { window.legioGame.input.viewMode = 'mobile'; });
  await start(touch);
  const tap = (page, action, on) => page.evaluate(({ action, on }) => {
    const el = document.querySelector('.t-btn[data-touch="' + action + '"]');
    el.dispatchEvent(new Event(on ? 'mousedown' : 'mouseup', { bubbles: true, cancelable: true }));
  }, { action, on });
  x0 = await pos(touch);
  await tap(touch, 'ur', true); await tap(touch, 'fire', true);
  await touch.waitForTimeout(450);
  await tap(touch, 'fire', false); await tap(touch, 'ur', false);
  sh = await shots(touch);
  check('tactile : coin ↗ + TIR : avance et tire en diagonale haut-droite', (await pos(touch)) > x0 + 30 && sh.length >= 1 && sh.every((s) => dirOf(s).up && dirOf(s).right), JSON.stringify(sh[0]));
  await start(touch);
  await tap(touch, 'dl', true); await tap(touch, 'fire', true);
  await touch.waitForTimeout(350);
  await tap(touch, 'fire', false); await tap(touch, 'dl', false);
  sh = await shots(touch);
  check('tactile : coin ↙ + TIR : diagonale bas-gauche', sh.length >= 1 && sh.every((s) => dirOf(s).down && dirOf(s).left), JSON.stringify(sh[0]));
  await start(touch);
  await tap(touch, 'up', true); await tap(touch, 'fire', true);
  await touch.waitForTimeout(300);
  await tap(touch, 'fire', false); await tap(touch, 'up', false);
  sh = await shots(touch);
  check('tactile : ▲ + TIR à l’arrêt : tir droit vers le haut', sh.length >= 1 && sh.every((s) => dirOf(s).up && !dirOf(s).right && !dirOf(s).left), JSON.stringify(sh[0]));
  await touch.context().close();

  // real enemies above and below, hero walking, real keyboard
  const real = await newPage();
  await real.evaluate(HOOK);
  const arena = async (aim) => {
    await start(real, { hero: 'guillaumus' });
    return real.evaluate(() => {
      const g = window.legioGame;
      const T = TILE_SIZE;
      const gy = g.groundY * T;
      // a field of motionless, sturdy enemies: two bands, high (above the hero) and low (below, on a ledge 4 rows down is not needed: we dig the ground away)
      const mk = (x, y) => { const e = new Enemy(x, y, 'grunt'); e.hp = 10000; e.update = () => {}; e.hitHeight = 28; return e; };
      g.enemies = [];
      for (let k = 0; k < 14; k++) for (let row = 0; row < 3; row++) g.enemies.push(mk(200 + k * 30, gy - 70 - row * 30));
      g.map.set(0, 0, 0);
      return g.enemies.length;
    });
  };
  const damage = (page) => page.evaluate(() => window.legioGame.enemies.reduce((s, e) => s + (10000 - e.hp), 0));
  await arena();
  const base0 = await damage(real);
  await real.keyboard.down('KeyD'); await real.keyboard.down('KeyF');
  await real.waitForTimeout(700);
  await real.keyboard.up('KeyF'); await real.keyboard.up('KeyD');
  const levelDamage = (await damage(real)) - base0;
  await arena();
  await real.keyboard.down('KeyD'); await real.keyboard.down('KeyR'); await real.keyboard.down('KeyF');
  await real.waitForTimeout(700);
  await real.keyboard.up('KeyF'); await real.keyboard.up('KeyR'); await real.keyboard.up('KeyD');
  const upDamage = await damage(real);
  check('vrais ennemis au-dessus : marche + R + F les touche, le tir à plat ne les touche pas', upDamage > 0 && levelDamage === 0, 'avec visée ' + upDamage + ' PV retirés, à plat ' + levelDamage);
  // below: hero high up, enemies on the ground under a gap
  await real.evaluate(() => {
    const g = window.legioGame;
    const T = TILE_SIZE;
    const gy = g.groundY * T;
    g.enemies = [];
    const p = g.players[0];
    p.x = 160; p.y = gy - 150; p.vy = 0; p.onGround = false;
    // a ledge for the hero, one-way platform (real ground feel)
    for (let c = 4; c < 12; c++) g.map.set(c, g.groundY - 7, 5);
    p.y = (g.groundY - 7) * T; p.vy = 0;
    const mk = (x, y) => { const e = new Enemy(x, y, 'grunt'); e.hp = 10000; e.update = () => {}; e.hitHeight = 28; return e; };
    for (let k = 0; k < 8; k++) g.enemies.push(mk(180 + k * 40, gy));
    window.__shots = [];
  });
  await real.waitForTimeout(250);
  await real.keyboard.down('KeyD'); await real.keyboard.down('KeyV'); await real.keyboard.down('KeyF');
  await real.waitForTimeout(600);
  await real.keyboard.up('KeyF'); await real.keyboard.up('KeyV'); await real.keyboard.up('KeyD');
  const downDamage = await damage(real);
  check('vrais ennemis au-dessous (héros sur une plateforme) : marche + V + F les touche', downDamage > 0, downDamage + ' PV retirés');
  await real.context().close();
}

/* ------------------------------------------------------------------ 5. versus: the AI aims, vertical deflection */
if (wanted(5)) {
  const page = await newPage();
  const r = await page.evaluate(async () => {
    const g = window.legioGame;
    const out = { runs: [] };
    for (const mapId of ['forum', 'pons', 'fornax']) {
      for (const level of ['normal', 'difficile']) {
        g.difficulty = level;
        const v = g.versus;
        v.setup.mode = 'zone';
        v.setup.size = 2;
        v.setup.map = mapId;
        v.setup.seats = [['p1', 'ai'], ['ai', 'ai']];
        v.start();
        const aiFighters = v.fighters.filter((f) => f.brain);
        let tiltFrames = 0, tiltShots = 0, shotsUp = 0, shotsDown = 0, err = null;
        const seen = new WeakSet();
        try {
          for (let i = 0; i < 4800; i++) {
            v.update(1 / 60);
            for (const f of aiFighters) {
              const c = f.cmd;
              if (c && (c.aimUp || c.aimDown)) { tiltFrames++; if (c.fire) tiltShots++; }
            }
            for (const s of v.shots) {
              if (seen.has(s)) continue;
              seen.add(s);
              if (s.vy < -200 && Math.abs(s.vx) < 20 + Math.abs(s.vy)) shotsUp++;
              if (s.vy > 200) shotsDown++;
            }
            if (v.over) break;
          }
        } catch (e) { err = String(e && e.stack || e); }
        out.runs.push({ mapId, level, frames: tiltFrames, fires: tiltShots, shotsUp, shotsDown, err, over: !!v.over, scores: v.over ? 'fini' : 'en cours' });
        g.leaveMission();
      }
    }
    // a vertical shot sent back by a melee: the vy flips too
    const v = g.versus;
    v.setup.size = 1; v.setup.seats = [['p1', 'ai'], ['ai', 'ai']];
    v.start();
    const me = v.fighters.find((f) => f.control === 'p1');
    const foe = v.fighters.find((f) => f.team !== me.team);
    const shot = new Projectile({ x: me.x + 10, y: me.y - 16, vx: 20, vy: 300, owner: 'player' });
    shot.team = foe.team; shot.world = v.worldFor(foe); shot.hitSet = new Set();
    v.shots.push(shot);
    me.meleeTimer = 0;
    me.melee(v.worldFor(me));
    out.deflect = { vx: shot.vx, vy: shot.vy, team: shot.team === me.team };
    g.leaveMission();
    return out;
  });
  for (const run of r.runs) {
    check('versus ' + run.mapId + ' ' + run.level + ' : 80 s de match IA sans erreur', !run.err, run.err || ('visées ' + run.frames + ' images, tirs inclinés ' + run.fires + ', projectiles vers le haut ' + run.shotsUp + ', vers le bas ' + run.shotsDown));
  }
  const total = r.runs.reduce((s, x) => s + x.fires, 0);
  check('versus : l’IA tire au moins une fois en visant en haut ou en bas sur l’ensemble des essais', total > 0, total + ' images de tir incliné');
  check('versus : un tir vertical renvoyé au corps à corps repart en sens inverse', r.deflect.vy < 0 && r.deflect.team === true, JSON.stringify(r.deflect));
  await page.context().close();
}

/* ------------------------------------------------------------------ 6. screens and touch layout */
if (wanted(6)) {
  const page = await newPage({ width: 1280, height: 720 });
  const t = await page.evaluate(() => document.querySelector('.controls-hint-bar').textContent);
  check('écran titre : les touches de visée sont indiquées (J1 R et V, J2 I et N)', /Viser haut\s*R\s*\/\s*bas\s*V/.test(t) && /Viser haut\s*I\s*\/\s*bas\s*N/.test(t), t.replace(/\s+/g, ' ').slice(0, 160));
  const set = await page.evaluate(() => document.getElementById('screen-settings').textContent.replace(/\s+/g, ' '));
  check('réglages : la manette et le clavier expliquent la visée', /stick droit/.test(set) && /viser en haut R/.test(set), '');
  const rows = await page.evaluate(() => {
    window.Salle.open();
    const item = Array.from(document.querySelectorAll('button, [role="button"], .sj-item')).find((b) => /Commandes/.test(b.textContent));
    if (item) item.click();
    const txt = document.body.innerText;
    window.Salle.close();
    return txt;
  });
  check('menu Pause : lignes « Viser en haut » et « Viser en bas » dans les commandes', /Viser en haut/.test(rows) && /Viser en bas/.test(rows), '');
  const codex = await page.evaluate(() => { const g = window.legioGame; return ARSENAL_CODEX.some((a) => a.id === 'aim') && /R \(J1\)/.test(ARSENAL_CODEX.find((a) => a.id === 'aim').desc); });
  check('codex (arsenal) : fiche « Visée haut et bas »', codex === true);
  const sprite = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; PixelRenderer.renderCodexSprite(c, 'arsenal', 'aim'); const d = c.getContext('2d').getImageData(0, 0, 64, 64).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
  check('codex : l’illustration de la visée se dessine', sprite > 200, sprite + ' pixels');
  // guide bubbles: keys, pad, touch
  const guide = await page.evaluate(() => {
    const g = window.legioGame;
    const text = () => window.FraterGuide.steps(g).map((s) => s.text).join(' | ');
    g.twoPlayer = false; g.p1Hero = 'guillaumus'; g.startMission(0);
    g.input.viewMode = 'pc';
    const keys = text();
    g.input.viewMode = 'mobile';
    const touch = text();
    g.input.viewMode = 'pc';
    return { keys, touch };
  });
  check('aide en jeu (clavier) : « Maintenez R pour viser en haut, V en bas »', /Maintenez R pour viser en haut, V en bas/.test(guide.keys), guide.keys.slice(0, 200));
  check('aide en jeu (tactile) : coins de la croix expliqués', /↖ ↗ ↙ ↘/.test(guide.touch), '');
  await page.evaluate(() => window.legioGame.goTitle());
  await page.context().close();

  // touch cross: 8 buttons, no overlap, all inside the cluster, on several phone sizes
  for (const [label, vp] of [['téléphone couché 844x390', { width: 844, height: 390 }], ['téléphone debout 390x844', { width: 390, height: 844 }], ['petit téléphone 360x640', { width: 360, height: 640 }]]) {
    const p = await newPage(vp);
    await p.evaluate(() => { const g = window.legioGame; g.input.viewMode = 'mobile'; g.twoPlayer = false; g.startMission(0); g.updateMobileHUDVisibility(); });
    await p.waitForTimeout(200);
    const lay = await p.evaluate(() => {
      const cluster = document.querySelector('.touch-cluster-left').getBoundingClientRect();
      const boxes = Array.from(document.querySelectorAll('.touch-cluster-left .t-btn')).map((b) => ({ a: b.getAttribute('data-touch'), r: b.getBoundingClientRect() }));
      const overlaps = [];
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i].r, b = boxes[j].r;
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlaps.push(boxes[i].a + '/' + boxes[j].a);
      }
      const inside = boxes.every((b) => b.r.left >= cluster.left - 1 && b.r.right <= cluster.right + 1 && b.r.top >= cluster.top - 1 && b.r.bottom <= cluster.bottom + 1);
      const shown = !document.getElementById('mobile-controls').classList.contains('hidden');
      // the cross against the action buttons on the right (their boxes, not the empty space around them)
      let clusterGap = true;
      for (const b of boxes) for (const o of document.querySelectorAll('.touch-cluster-right .t-btn')) {
        const a = b.r, c = o.getBoundingClientRect();
        if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) clusterGap = false;
      }
      const small = Math.min(...boxes.map((b) => Math.min(b.r.width, b.r.height)));
      return { n: boxes.length, overlaps, inside, shown, clusterGap, small: Math.round(small) };
    });
    check('croix tactile (' + label + ') : 8 boutons visibles, sans chevauchement, dans leur zone, taille mini ' + lay.small + ' px', lay.shown && lay.n === 8 && lay.overlaps.length === 0 && lay.inside && lay.clusterGap && lay.small >= 44, JSON.stringify(lay));
    await p.context().close();
  }
}

await browser.close();
server.close();
console.log(errors.length ? 'ERREURS CONSOLE :\n' + errors.join('\n') : 'ok    aucune erreur de console');
if (errors.length) fails++;
console.log(fails ? fails + ' échec(s)' : 'tout est vert');
process.exit(fails ? 1 : 0);
