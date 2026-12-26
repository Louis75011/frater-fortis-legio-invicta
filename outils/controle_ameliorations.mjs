#!/usr/bin/env node
/*
 * Checks of version 1.8.0 in an invisible, silent Chromium (headless shell, --mute-audio):
 *  1. jump assists (keyboard, gamepad, touch, coop, versus): coyote time, jump memory, same height, no double jump
 *  2. levels I to IV: each its own shape, walkable to the boss, everything reachable, nobody can be trapped
 *  3. bosses I to IV: own announced move, second phase, moves that can be dodged, victory
 *  4. entrances of the nine bosses, opening scene, game frozen meanwhile
 *  5. portraits, names, vibrations, views on computer and phone
 * Usage: node outils/controle_ameliorations.mjs [--only=n]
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
const wanted = (n) => !only || only === String(n);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = 'http://localhost:' + server.address().port + '/';
const exe = fs.readdirSync('/home/louisrouanet/.cache/ms-playwright').filter((d) => d.startsWith('chromium_headless_shell'))[0];
const browser = await chromium.launch({ executablePath: '/home/louisrouanet/.cache/ms-playwright/' + exe + '/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--mute-audio'] });
const errors = [];
let fails = 0;
const check = (name, ok, extra) => { console.log((ok ? 'ok    ' : 'ECHEC ') + name + (extra ? ' : ' + extra : '')); if (!ok) fails++; };

// A page with fake gamepads; `drive` stops the loop so that the test runs the frames itself.
async function open(query = '?nointro', viewport = { width: 1280, height: 800 }, drive = true) {
  const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
  await context.addInitScript(() => {
    window.rumbles = [];
    window.fakePads = [];
    navigator.getGamepads = () => window.fakePads;
    window.makePad = (index) => ({
      index, connected: true, id: 'pad' + index, axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
      vibrationActuator: { playEffect: (type, o) => { window.rumbles.push({ index, ...o }); return Promise.resolve(); } }
    });
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(url + query);
  await page.waitForFunction(() => window.legioGame && window.legioGame.versus);
  if (drive) {
    await page.evaluate(() => {
      const g = window.legioGame;
      g.loop = () => {};
      window.Salle.firstGuide = () => Promise.resolve(false);
      window.Salle.guide = () => Promise.resolve();
      window.step = (n) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
    });
  }
  return page;
}

/* ------------------------------------------------------------------ 1. jump */
if (wanted(1)) {
  const page = await open();
  await page.evaluate(() => {
    const g = window.legioGame;
    // A flat floor that ends at column 30, over a void.
    window.arena = (hero = 'guillaumus', two = false) => {
      g.p1Hero = hero; g.twoPlayer = two; g.startMission(0);
      g.enemies = []; g.props = []; g.cages = []; g.checkpoints = []; g.boss = null; g.heli = null;
      const map = new TileMap(60, 26, 'frontier');
      for (let c = 0; c < 30; c++) for (let r = 18; r < 26; r++) map.set(c, r, 6);
      g.map = map;
      for (const p of g.players) { p.x = 20 * 24; p.y = 18 * 24; p.invuln = 0; }
      window.step(5);
    };
  });
  for (const hero of ['guillaumus', 'luigus', 'ludovicus']) {
    const r = await page.evaluate((hero) => {
      const g = window.legioGame;
      const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));
      const press = () => { key('keydown', 'KeyZ'); window.step(1); key('keyup', 'KeyZ'); };
      // Coyote: press n frames after the feet left the ledge.
      const late = (frames) => {
        window.arena(hero);
        const p = g.players[0];
        p.x = 29 * 24;
        key('keydown', 'KeyD');
        for (let i = 0; i < 90 && p.onGround; i++) window.step(1);
        window.step(frames);
        press();
        key('keyup', 'KeyD');
        return p.vy < -300;
      };
      // Memory: press n frames before landing.
      const early = (frames) => {
        window.arena(hero);
        const p = g.players[0];
        const fall = () => { p.y = 18 * 24 - 90; p.vy = 0; p.onGround = false; p.resetJumpAssist(); };
        fall();
        let total = 0;
        while (!p.onGround) { window.step(1); total++; }
        fall();
        window.step(total - frames);
        press();
        let jumped = false;
        for (let i = 0; i < frames + 2; i++) { window.step(1); if (p.vy < -300) jumped = true; }
        return jumped;
      };
      // Height of a jump from the ground, and a second press in the air.
      const height = (again) => {
        window.arena(hero);
        const p = g.players[0];
        const floor = p.y;
        press();
        let top = p.y, second = false;
        for (let i = 0; i < 60; i++) {
          if (again && (i === 3 || i === 20)) { const before = p.vy; press(); if (p.vy < before) second = true; }
          window.step(1);
          top = Math.min(top, p.y);
        }
        return { rise: floor - top, second };
      };
      const jumpForce = HERO_DATA[hero].jumpForce;
      let expected = 0;
      for (let v = jumpForce + 1180 / 60; v < 0; v += 1180 / 60) expected -= v / 60;
      return { c4: late(4), c10: late(10), b6: early(6), b12: early(12), one: height(false), two: height(true), expected };
    }, hero);
    check(`saut ${hero} (clavier) : accepté 0,07 s après le bord, refusé après 0,17 s`, r.c4 && !r.c10, `${r.c4} ${r.c10}`);
    check(`saut ${hero} : appui 0,10 s avant le sol retenu, 0,20 s avant oublié`, r.b6 && !r.b12, `${r.b6} ${r.b12}`);
    check(`saut ${hero} : hauteur inchangée, pas de double saut`, Math.abs(r.one.rise - r.expected) < 3 && !r.two.second && Math.abs(r.two.rise - r.one.rise) < 0.5, `${r.one.rise.toFixed(1)} px pour ${r.expected.toFixed(1)}`);
  }
  const devices = await page.evaluate(() => {
    const g = window.legioGame;
    const ledge = (p) => { p.x = 30 * 24 + 8; p.y = 18 * 24 + 2; p.onGround = false; p.vy = 40; p.coyoteTimer = 0.08; };
    // Gamepad A, coop: pad 2 is the second player.
    window.fakePads = [window.makePad(0), window.makePad(1)];
    window.arena('guillaumus', true);
    ledge(g.players[1]);
    window.fakePads[1].buttons[0].pressed = true;
    window.step(1);
    const pad = g.players[1].vy < -300 && g.players[0].vy === 0;
    window.fakePads = [];
    window.step(1);
    // Touch button.
    window.arena('guillaumus');
    ledge(g.players[0]);
    document.querySelector('.t-jump').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    window.step(1);
    const touch = g.players[0].vy < -300;
    document.querySelector('.t-jump').dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
    // Versus: a human has the assists, the AI keeps the bare physics.
    g.versus.setup = { mode: 'zone', size: 1, map: 'forum', seats: [['p1', 'ai'], ['ai', 'ai']], heroes: { p1: 'guillaumus', p2: 'florianus' } };
    g.versus.start();
    const [human, bot] = g.versus.fighters;
    window.step(3);
    bot.brain = null; bot.cmd = { jump: false };
    for (const f of [human, bot]) { f.x = 200 + (f === bot ? 300 : 0); f.y = 100; f.onGround = false; f.vy = 40; f.coyoteTimer = 0.08; }
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ' }));
    bot.cmd = { jump: true };
    window.step(1);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyZ' }));
    return { pad, touch, human: human.vy < -300, bot: bot.vy > 0 };
  });
  check('saut : tolérance à la manette (coop, J2 seul) et au tactile', devices.pad && devices.touch, JSON.stringify(devices));
  check('saut : tolérance en versus pour l’humain, IA inchangée', devices.human && devices.bot);
  await page.context().close();
}

/* ------------------------------------------------------------------ 2. levels I to IV */
if (wanted(2)) {
  const page = await open();
  await page.evaluate(() => { window.SalleEntree.montrer = () => Promise.resolve(); });
  const shapes = [];
  for (const id of [0, 1, 2, 3]) {
    for (const hero of ['ludovicus', 'guillaumus', 'luigus']) {
      const way = await page.evaluate(([id, hero]) => {
        const g = window.legioGame;
        let cmd = {};
        g.input.getPlayerInput = () => ({ left: false, right: false, up: false, down: false, jump: false, fire: false, melee: false, special: false, ...cmd });
        g.p1Hero = hero; g.twoPlayer = false; g.startMission(id);
        g.enemies = []; g.props = []; g.cages = [];
        const p = g.players[0];
        let falls = 0;
        const originalHurt = p.hurt;
        p.hurt = function (game, pit) { if (pit) { falls++; originalHurt.call(this, game, pit); this.lives = 9; } };
        let frames = 0, best = p.x, stuck = 0;
        while (frames < 60 * 240 && !g.boss.activated) {
          const c = Math.floor((p.x + 14) / TILE_SIZE), r = Math.floor((p.y + 2) / TILE_SIZE);
          // A pit ahead (nothing for three rows), not a mere step down.
          const ground = [0, 1, 2].some((k) => g.map.isSolid(c, r + k) || g.map.isPlatform(c, r + k));
          const standing = p.onGround || p.coyoteTimer > 0;
          const gap = standing && !ground;
          const wall = g.map.isSolid(Math.floor((p.x + 16) / TILE_SIZE), Math.floor((p.y - 8) / TILE_SIZE));
          // In the air, coming down on an island with a pit just beyond: stop there, as a player would.
          const under = (x) => [0, 1, 2, 3, 4, 5, 6].some((k) => g.map.isSolid(Math.floor(x / TILE_SIZE), r + k) || g.map.isPlatform(Math.floor(x / TILE_SIZE), r + k));
          const hold = !p.onGround && p.vy > 0 && under(p.x + 6) && !under(p.x + 52);
          cmd = { right: !hold, jump: gap || ((wall || stuck > 30) && p.onGround && frames % 2 === 0), fire: wall || stuck > 45, down: stuck > 90 && stuck % 120 > 60 };
          window.step(1); frames++;
          if (p.x > best + 2) { best = p.x; stuck = 0; } else stuck++;
        }
        p.hurt = originalHurt;
        return { reached: !!g.boss.activated, falls, seconds: Math.round(frames / 60), col: Math.round(best / TILE_SIZE) };
      }, [id, hero]);
      check(`niveau ${id + 1} : ${hero} atteint le boss à pied`, way.reached && way.falls === 0, JSON.stringify(way));
    }
    // Reachability with the slowest hero and the real physics, intact and with everything breakable destroyed.
    const map = await page.evaluate((id) => {
      const g = window.legioGame;
      const hero = HERO_DATA.ludovicus;
      const analyse = (destroy) => {
        const level = LevelBuilder.build(id);
        const m = level.map;
        if (destroy) for (let c = 0; c < m.cols; c++) for (let r = 0; r < m.rows; r++) if (m.get(c, r) >= 1 && m.get(c, r) <= 5) m.set(c, r, 0);
        const nav = new window.FraterVersus.Navigation(m, hero.speed, hero.jumpForce);
        // Ground reachable from a segment.
        const from = (start) => {
          const seen = new Set([start]);
          const todo = [start];
          while (todo.length) for (const e of todo.pop().edges) if (!seen.has(e.to)) { seen.add(e.to); todo.push(e.to); }
          return seen;
        };
        const start = nav.below(4 * TILE_SIZE, (level.groundY - 4) * TILE_SIZE);
        const all = from(start);
        const goal = nav.below(level.boss.x, (level.groundY - 2) * TILE_SIZE);
        const near = (o) => [...all].some((s) => Math.abs(s.y - o.y) < 2 && o.x >= s.x0 - 16 && o.x <= s.x1 + 16);
        const traps = [...all].filter((s) => !from(s).has(goal)).map((s) => `${Math.round(s.x0 / TILE_SIZE)}-${Math.round(s.x1 / TILE_SIZE)}@${s.row}`);
        return {
          goal: all.has(goal), traps,
          cages: level.cages.filter(near).length, total: level.cages.length,
          flags: level.checkpoints.filter(near).length, flagTotal: level.checkpoints.length
        };
      };
      const level = LevelBuilder.build(id);
      let shape = '';
      for (let c = 0; c < level.map.cols; c++) {
        let n = 0;
        for (let r = 0; r < level.map.rows; r++) if (level.map.get(c, r)) n = n * 3 + level.map.get(c, r);
        shape += (n % 997) + ',';
      }
      return { intact: analyse(false), ruined: analyse(true), shape, cards: CAMPAIGN_LEVELS[id].cages };
    }, id);
    shapes.push(map.shape);
    const i = map.intact;
    check(`niveau ${id + 1} : boss, cages (${i.cages}/${i.total}) et drapeaux (${i.flags}/${i.flagTotal}) accessibles, aucun cul-de-sac`,
      i.goal && i.cages === i.total && i.total === map.cards && i.flags === i.flagTotal && !i.traps.length, i.traps.join(' '));
    check(`niveau ${id + 1} : tout détruit, le héros peut toujours rejoindre le boss`, map.ruined.goal && !map.ruined.traps.length, map.ruined.traps.join(' '));
  }
  check('niveaux I à IV : quatre tracés différents', new Set(shapes).size === 4);
  await page.context().close();
}

/* ------------------------------------------------------------------ 3. bosses I to IV */
if (wanted(3)) {
  const page = await open();
  await page.evaluate(() => {
    window.SalleEntree.montrer = () => Promise.resolve();
    const g = window.legioGame;
    window.cmd = {};
    g.input.getPlayerInput = () => ({ left: false, right: false, up: false, down: false, jump: false, fire: false, melee: false, special: false, ...window.cmd });
    window.duel = (id) => {
      g.twoPlayer = false; g.p1Hero = 'guillaumus'; g.startMission(id);
      g.enemies = []; g.props = [];
      const p = g.players[0];
      p.x = g.boss.x - 200; p.y = g.groundY * TILE_SIZE; g.snapCamera();
      p.hurts = 0;
      p.hurt = function () { this.hurts++; };
      window.step(2);
      return p;
    };
  });
  const kinds = { 0: 'pilum', 1: 'sweep', 2: 'geyser', 3: 'wheel' };
  for (const id of [0, 1, 2, 3]) {
    const fight = await page.evaluate((id) => {
      const g = window.legioGame;
      const run = (angry) => {
        const p = window.duel(id);
        const boss = g.boss;
        if (angry) boss.hp = boss.maxHp * 0.4;
        const seen = new Set();
        let shots = 0, most = 0, passes = 0, was = false;
        const known = new WeakSet();
        for (let i = 0; i < 60 * 30; i++) {
          p.invuln = 0;
          window.step(1);
          for (const z of boss.zones) seen.add(z.kind);
          if (boss.sweep) { seen.add('sweep'); if (!was) passes++; }
          was = !!boss.sweep;
          most = Math.max(most, boss.zones.length);
          for (const pr of g.projectiles) if (pr.owner === 'enemy' && !known.has(pr)) { known.add(pr); shots++; }
        }
        return { seen: [...seen], shots, hurts: p.hurts, most, passes, enraged: !!boss.enraged, col: boss.x / TILE_SIZE, cols: g.map.cols };
      };
      return { calm: run(false), angry: run(true) };
    }, id);
    const { calm, angry } = fight;
    check(`boss ${id + 1} : geste annoncé propre (${kinds[id]}) et il touche un héros immobile`, calm.seen.join() === kinds[id] && calm.hurts > 0 && calm.shots >= (id === 1 ? 10 : 5) && calm.col < calm.cols - 3, JSON.stringify({ seen: calm.seen, shots: calm.shots, hurts: calm.hurts }));
    const stronger = id === 0 ? angry.most > calm.most : id === 1 ? angry.passes > calm.passes : id === 2 ? angry.most > calm.most : angry.seen.includes('ray');
    check(`boss ${id + 1} : seconde phase sous la moitié de la vie`, !calm.enraged && angry.enraged && stronger, JSON.stringify({ seen: angry.seen, most: [calm.most, angry.most], passes: [calm.passes, angry.passes] }));
    const end = await page.evaluate((id) => {
      const g = window.legioGame;
      g.startMission(id); g.enemies = [];
      const p = g.players[0];
      g.boss.takeDamage(99999, g);
      window.cmd = {};
      window.step(240);
      p.x = g.heli.x; p.y = g.heli.y + g.heli.ladderLen; p.invuln = 5;
      window.step(60 * 12);
      return g.state;
    }, id);
    check(`boss ${id + 1} : abattu, hélicoptère, victoire`, end === 'victory', end);
  }
  const dodge = await page.evaluate(() => {
    const g = window.legioGame;
    // The gunship sweeping over a hero who stands or crouches.
    const sweep = (crouch) => {
      const p = window.duel(1);
      g.boss.attackTimer = 99;
      g.boss.dive(g, p, 1, 0.5);
      window.cmd = { down: crouch };
      p.hurts = 0;
      for (let i = 0; i < 150; i++) { p.invuln = 0; window.step(1); }
      window.cmd = {};
      return p.hurts;
    };
    const ray = (low, cmd) => {
      const p = window.duel(3);
      g.boss.attackTimer = 0.9; g.boss.move = 'ray'; g.boss.rayLow = low; g.boss.windup = 0.05;
      window.cmd = cmd;
      p.hurts = 0;
      for (let i = 0; i < 24; i++) { window.cmd = { ...cmd, jump: cmd.jump && i === 0 }; if (!cmd.jump) p.invuln = 0; else p.invuln = 0; window.step(1); g.projectiles = []; }
      window.cmd = {};
      return p.hurts;
    };
    // Pila: standing on a mark hurts, standing between two does not.
    const pilum = (offset) => {
      const p = window.duel(0);
      g.boss.attackTimer = 99; g.boss.turn = 2; g.boss.attackTimer = 0;
      window.step(1);
      for (let i = 0; i < 60 && !g.boss.zones.length; i++) window.step(1);
      const marks = g.boss.zones.map((z) => z.x);
      p.x = marks[0] + offset; p.hurts = 0;
      for (let i = 0; i < 70; i++) { p.invuln = 0; g.projectiles = []; window.step(1); }
      return p.hurts;
    };
    return { standing: sweep(false), crouching: sweep(true), highStand: ray(false, {}), highCrouch: ray(false, { down: true }), onMark: pilum(0), aside: pilum(40) };
  });
  check('boss II : le piqué touche debout, passe au-dessus baissé', dodge.standing > 0 && dodge.crouching === 0, JSON.stringify(dodge));
  check('boss IV : le rayon haut touche debout, pas baissé', dodge.highStand > 0 && dodge.highCrouch === 0);
  check('boss I : le javelot touche sur la marque, pas à côté', dodge.onMark > 0 && dodge.aside === 0);
  const far = await page.evaluate(() => {
    const g = window.legioGame;
    return [0, 6, 7, 8, 9].map((id) => {
      g.startMission(id); g.enemies = [];
      g.boss.takeDamage(10, g);
      g.players[0].invuln = 99;
      window.step(300);
      return Number.isFinite(g.boss.x) && (id !== 6 || Number.isFinite(g.boss.clock)) && g.boss.woken;
    });
  });
  check('boss touché de loin : il se réveille sans erreur', far.every(Boolean), far.join());
  await page.context().close();
}

/* ------------------------------------------------------------------ 4. entrances and opening */
if (wanted(4)) {
  const page = await open('?nointro', { width: 1280, height: 800 });
  for (const id of [0, 1, 2, 3, 4, 6, 7, 8, 9]) {
    const r = await page.evaluate(async (id) => {
      const g = window.legioGame;
      g.twoPlayer = false; g.startMission(id); g.enemies = [];
      const p = g.players[0];
      p.x = g.boss.x - 260; p.y = g.groundY * TILE_SIZE; p.invuln = 99;
      window.step(3);
      const shown = window.SalleEntree.ouverte();
      const name = shown ? document.querySelector('.entree-nom').textContent : '';
      const time = g.missionTime, x = g.boss.x;
      window.step(30);
      const frozen = g.missionTime === time && g.boss.x === x;
      const text = shown ? document.querySelector('.entree').textContent : '';
      await new Promise((r) => setTimeout(r, 650));
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter' }));
      const closed = !window.SalleEntree.ouverte();
      window.step(30);
      return { shown, ok: name === g.boss.name && frozen && closed && g.missionTime > time && !window.SalleEntree.ouverte() && !text.includes('\u2014') };
    }, id);
    check(`entrée du boss (niveau interne ${id}) : carton, jeu figé, fermé par Entrée, une seule fois`, r.shown && r.ok, JSON.stringify(r));
  }
  await page.context().close();

  const scene = await open('', { width: 1280, height: 800 }, false);
  await scene.waitForFunction(() => !window.SalleIntro.active() || true);
  await scene.keyboard.press('Space');
  await scene.waitForFunction(() => !window.SalleIntro.active());
  await scene.evaluate(() => { const g = window.legioGame; g.twoPlayer = false; g.startMission(0); });
  const t0 = await scene.evaluate(() => [window.FraterOuverture.ouverte(), window.legioGame.missionTime]);
  await scene.waitForTimeout(900);
  const t1 = await scene.evaluate(() => [window.FraterOuverture.ouverte(), window.legioGame.missionTime]);
  await scene.keyboard.press('Enter');
  await scene.waitForTimeout(300);
  const after = await scene.evaluate(() => [window.FraterOuverture.ouverte(), window.Salle.isOpen()]);
  check('ouverture de campagne : jouée à la première mission, jeu figé, passable, puis le récit', t0[0] && t1[0] && t1[1] === t0[1] && !after[0] && after[1], JSON.stringify({ t0, t1, after }));
  const again = await scene.evaluate(() => { window.Salle.close(); window.legioGame.startMission(1); return window.FraterOuverture.ouverte(); });
  check('ouverture de campagne : pas rejouée ensuite', !again);
  await scene.context().close();
}

/* ------------------------------------------------------------------ 5. portraits, names, vibrations, views */
if (wanted(5)) {
  const page = await open();
  const art = await page.evaluate(() => {
    const P = window.FraterPortraits;
    const prints = new Set();
    for (const [kind, ids] of [['hero', P.heroes], ['boss', P.bosses]]) {
      for (const id of ids) {
        const c = document.createElement('canvas');
        c.width = c.height = 240;
        P[kind](c.getContext('2d'), 240, 240, id, 0.7);
        prints.add(c.toDataURL());
      }
    }
    const g = window.legioGame;
    g.twoPlayer = true; g.openCampaignScreen();
    const selection = document.querySelectorAll('.hero-portrait canvas').length;
    g.populateCodex('heroes');
    const heroes = document.querySelectorAll('.codex-portrait').length;
    g.populateCodex('enemies');
    const bosses = document.querySelectorAll('.codex-portrait').length;
    return { n: prints.size, selection, heroes, bosses };
  });
  check('portraits : 17 dessins distincts, à la sélection et dans le Codex', art.n === 17 && art.selection === 2 && art.heroes === 8 && art.bosses === 9, JSON.stringify(art));

  const sources = ['index.html', 'README.md', ...fs.readdirSync(path.join(root, 'js')).filter((f) => !['socle.js', 'intro.js', 'entree.js'].includes(f)).map((f) => 'js/' + f)];
  const texts = sources.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
  check('niveau IV : « ARX FRATRUM » partout, plus de « FRATER FORTIA »', !/frater fortia|IV\. FORTIA/i.test(texts) && texts.includes('ARX FRATRUM'));
  check('textes sans tiret long', !texts.includes('\u2014'));

  const shake = await page.evaluate(() => {
    const g = window.legioGame;
    window.fakePads = [window.makePad(0), window.makePad(1)];
    const count = (fn) => { window.rumbles = []; fn(); return window.rumbles.map((r) => r.index).join(); };
    g.twoPlayer = true; g.startMission(0); g.enemies = [];
    const hurt = count(() => { g.players[1].invuln = 0; g.players[1].hurt(g); });
    const blast = count(() => g.triggerExplosion(2000, 100, 68, 1, false));
    const boss = count(() => g.boss.takeDamage(99999, g));
    window.SalleEntree.reglage.set(false);
    const off = count(() => { g.players[0].invuln = 0; g.players[0].hurt(g); });
    window.SalleEntree.reglage.set(true);
    window.fakePads = [];
    window.Salle.open();
    const menu = document.body.textContent.includes('Vibration des manettes');
    window.Salle.close();
    return { hurt, blast, boss, off, menu };
  });
  check('vibrations : dégâts (bonne manette), explosion, boss abattu', shake.hurt === '1' && shake.blast === '0,1' && shake.boss.startsWith('0,1'), JSON.stringify(shake));
  check('vibrations : réglage dans le menu Pause, coupées quand il est désactivé', shake.menu && shake.off === '');

  const zoom = await page.evaluate(() => {
    const g = window.legioGame;
    const at = (w, h, dx) => { const cam = new Camera(); cam.update(1, [{ x: 500, y: 400 }, ...(dx ? [{ x: 500 + dx, y: 400 }] : [])], 9000, 624, w, h); return +cam.zoom.toFixed(2); };
    return { pc: at(1280, 800), hd: at(1280, 720), phone: at(844, 390), tall: at(390, 844), coop: at(1280, 800, 600) };
  });
  check('vue : plus rapprochée sur ordinateur, inchangée sur téléphone, recule en coop', zoom.pc === 1.98 && zoom.hd === 1.87 && zoom.phone === 1.65 && zoom.tall === 1.25 && zoom.coop < 1.7, JSON.stringify(zoom));
  await page.context().close();
  for (const [w, h] of [[844, 390], [390, 844]]) {
    const phone = await open('?nointro', { width: w, height: h });
    await phone.evaluate(() => { const g = window.legioGame; for (const id of [0, 1, 2, 3, 4]) { g.startMission(id); window.step(5); g.render(); } g.openCampaignScreen(); });
    const fits = await phone.evaluate(() => [...document.querySelectorAll('.hero-portrait')].every((e) => e.getBoundingClientRect().right <= window.innerWidth));
    check(`téléphone ${w}x${h} : niveaux dessinés, portraits dans l'écran`, fits);
    await phone.context().close();
  }
}

check('aucune erreur de page', errors.length === 0, errors.slice(0, 5).join(' | '));
await browser.close();
server.close();
process.exit(fails ? 1 : 0);
