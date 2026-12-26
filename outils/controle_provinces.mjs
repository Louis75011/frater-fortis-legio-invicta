#!/usr/bin/env node
/*
 * Checks of the four provinces (levels VI to IX) in an invisible, silent Chromium:
 *  - a hero with the real physics walks from the start to the boss (enemies removed, never hurt by them)
 *  - no fall into the sea or a chasm on that way, unless the jump is missed
 *  - each boss attacks, can be hit, and its death leads to the helicopter and the victory screen
 *  - campaign order, cards, codex and records; no page error
 * Usage: node outils/controle_provinces.mjs [--shots=dir]
 */
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire('/home/louisrouanet/outils/arx-playwright/package.json');
const { chromium } = require('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const shots = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const exe = fs.readdirSync('/home/louisrouanet/.cache/ms-playwright').filter((d) => d.startsWith('chromium_headless_shell'))[0];
const browser = await chromium.launch({ executablePath: '/home/louisrouanet/.cache/ms-playwright/' + exe + '/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--mute-audio'] });
const errors = [];
let fails = 0;
const check = (name, ok, extra) => { console.log((ok ? 'ok    ' : 'ECHEC ') + name + (extra ? ' : ' + extra : '')); if (!ok) fails++; };

const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
const page = await context.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.goto('http://localhost:' + server.address().port + '/?nointro');
await page.waitForFunction(() => window.legioGame && window.legioGame.versus);
await page.evaluate(() => {
  const g = window.legioGame;
  g.loop = () => {};                                   // the test drives the frames itself
  window.Salle.firstGuide = () => Promise.resolve(false);
  window.Salle.guide = () => Promise.resolve();
  window.SalleEntree.montrer = () => Promise.resolve(); // the entrance cards are checked in controle_ameliorations.mjs
  window.cmd = {};
  g.input.getPlayerInput = () => ({ left: false, right: false, up: false, down: false, jump: false, fire: false, melee: false, special: false, ...window.cmd });
  window.step = (n) => { for (let i = 0; i < n; i++) g.update(1 / 60); };
});

for (const id of [6, 7, 8, 9]) {
  for (const hero of ['ludovicus', 'guillaumus', 'maximus']) {
    const way = await page.evaluate(([id, hero]) => {
      const g = window.legioGame;
      g.p1Hero = hero; g.twoPlayer = false; g.startMission(id);
      g.enemies = []; g.props = []; g.cages = [];
      const p = g.players[0];
      let falls = 0;
      const originalHurt = p.hurt;
      p.hurt = function (game, pit) { if (pit) { falls++; originalHurt.call(this, game, pit); this.lives = 9; } };
      let frames = 0, best = p.x, stuck = 0;
      while (frames < 60 * 240 && !g.boss.activated) {
        const c = Math.floor((p.x + 14) / TILE_SIZE), r = Math.floor((p.y + 2) / TILE_SIZE);
        const gap = p.onGround && !g.map.isSolid(c, r) && !g.map.isPlatform(c, r);
        const wall = g.map.isSolid(Math.floor((p.x + 16) / TILE_SIZE), Math.floor((p.y - 8) / TILE_SIZE));
        window.cmd = { right: true, jump: gap || wall || stuck > 30, fire: wall || stuck > 60, down: false };
        g.hazardClock = 0;
        window.step(1); frames++;
        if (p.x > best + 2) { best = p.x; stuck = 0; } else stuck++;
      }
      p.hurt = originalHurt;
      return { reached: !!g.boss.activated, falls, seconds: Math.round(frames / 60), col: Math.round(best / TILE_SIZE) };
    }, [id, hero]);
    check(`niveau ${id} : ${hero} atteint le boss à pied`, way.reached && way.falls === 0, JSON.stringify(way));
  }

  const fight = await page.evaluate((id) => {
    const g = window.legioGame;
    g.p1Hero = 'guillaumus'; g.startMission(id);
    const boss = g.boss, p = g.players[0];
    g.enemies = [];
    p.x = boss.x - 200; p.y = g.groundY * TILE_SIZE; g.snapCamera();
    let shotsFired = 0, under = 0, hurt = 0, minX = boss.x, maxX = boss.x;
    const seen = new WeakSet();
    p.hurt = () => { hurt++; };
    window.cmd = {};
    for (let i = 0; i < 60 * 30; i++) {
      window.step(1);
      for (const pr of g.projectiles) if (pr.owner === 'enemy' && !seen.has(pr)) { seen.add(pr); shotsFired++; }
      if (boss.submerged) under++;
      minX = Math.min(minX, boss.x); maxX = Math.max(maxX, boss.x);
    }
    const hp = boss.hp;
    boss.submerged = false;
    boss.takeDamage(100, g);
    const hit = boss.hp < hp;
    return { shotsFired, under, hurt, hit, minCol: Math.round(minX / TILE_SIZE), maxCol: Math.round(maxX / TILE_SIZE), cols: g.map.cols };
  }, id);
  check(`niveau ${id} : le boss attaque, atteint le héros immobile et peut être touché`, fight.shotsFired > 10 && fight.hurt > 0 && fight.hit && fight.maxCol < fight.cols - 3, JSON.stringify(fight));
  if (shots) {
    await page.evaluate(() => { const g = window.legioGame; g.players[0].invuln = 0; window.step(20); g.render(); });
    await page.screenshot({ path: path.join(shots, `boss${id}.png`) });
    await page.evaluate((id) => { const g = window.legioGame; g.startMission(id); const p = g.players[0]; p.x = 40 * TILE_SIZE; p.y = (id === 7 ? 12 : 18) * TILE_SIZE; g.snapCamera(); window.step(20); g.render(); }, id);
    await page.screenshot({ path: path.join(shots, `level${id}.png`) });
    await page.evaluate((id) => { window.legioGame.startMission(id); }, id);
  }

  const end = await page.evaluate((id) => {
    const g = window.legioGame;
    g.startMission(id);
    g.enemies = [];
    const p = g.players[0];
    g.boss.takeDamage(99999, g);
    window.cmd = {};
    window.step(240);
    p.x = g.heli.x; p.y = g.heli.y + g.heli.ladderLen; p.invuln = 5;
    window.step(60 * 12);
    return { state: g.state, title: document.getElementById('result-subtitle').textContent, next: document.getElementById('btn-next-level').style.display, record: window.Salle.stat('time_' + id + '_' + g.difficulty, null) };
  }, id);
  check(`niveau ${id} : boss abattu, hélicoptère, victoire et record`, end.state === 'victory' && end.record !== null && end.next === 'flex', JSON.stringify(end));
}

const menus = await page.evaluate(() => {
  const g = window.legioGame;
  g.openCampaignScreen();
  const cards = Array.from(document.querySelectorAll('.level-card h3')).map((h) => h.textContent.split(' - ')[0]);
  g.selectedLevel = 4;
  document.getElementById('btn-next-level').onclick();
  const afterFive = g.selectedLevel;
  g.startMission(9); document.getElementById('btn-next-level').onclick();
  const afterNine = g.selectedLevel;
  g.populateCodex('enemies');
  g.startMission(6);
  const cage = g.cages.find((c) => c.champion);
  g.players[0].specialAmmo = 1; cage.open(g);
  return { cards, afterFive, afterNine, special: g.players[0].specialAmmo, banner: g.banner && g.banner.text };
});
check('carte : niveaux I à IX puis arène', menus.cards.join() === ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'BONUS'].map((c) => 'NIVEAU ' + c).join(), menus.cards.join(' '));
check('niveau suivant : V mène à VI, IX à l’arène', menus.afterFive === 6 && menus.afterNine === 5, `${menus.afterFive} ${menus.afterNine}`);
check('cage du héros : spéciaux ajoutés et annonce', menus.special >= 4 && /DON JUAN/.test(menus.banner || ''), `${menus.special} ${menus.banner}`);
check('aucune erreur de page', errors.length === 0, errors.slice(0, 5).join(' | '));

await browser.close();
server.close();
process.exit(fails ? 1 : 0);
