// The four provinces (1.7.0): levels VI to IX, their bosses, hazards and scenery.
// Loaded after the game script: it adds to the campaign without rewriting the engine.
(function () {
  'use strict';

  const T = TILE_SIZE;
  const ARENA_ID = 5;          // the survival arena keeps its id, so that its records stay valid
  const GROUND = 18;
  const ROWS = 24;

  Object.assign(BIOME_STYLES, {
    sea:   { skyTop: '#06203F', skyBot: '#1D6A96', dirtTop: '#C9A26B', dirtBody: '#6B4226', rock: '#4B5563' },
    alps:  { skyTop: '#1B3A5C', skyBot: '#9CC3DE', dirtTop: '#F1F5F9', dirtBody: '#5B6675', rock: '#475569' },
    siege: { skyTop: '#1C0F1F', skyBot: '#8A3B22', dirtTop: '#A8A29E', dirtBody: '#57534E', rock: '#44403C' },
    crypt: { skyTop: '#0A0807', skyBot: '#241C17', dirtTop: '#A8957A', dirtBody: '#4A3F35', rock: '#2F2924' }
  });

  CAMPAIGN_LEVELS.push(
    {
      id: 6, code: 'VI', title: 'MARE NOSTRUM', subtitle: 'La Flotte Captive - Boss : Leviathan', biome: 'sea', music: 'gloria',
      desc: 'De galère en galère au-dessus des flots : une chute se paie d’une vie. Au bout de la flotte, le Léviathan surgit des eaux.',
      cages: 4, difficulty: '★★★☆☆'
    },
    {
      id: 7, code: 'VII', title: 'ALPES AETERNAE', subtitle: 'Le Col des Géants - Boss : Gigas Alpium', biome: 'alps', music: 'silva',
      desc: 'Escaladez les cimes sous les éboulements. Le Géant des Alpes frappe le sol : sautez l’onde de choc.',
      cages: 4, difficulty: '★★★★☆'
    },
    {
      id: 8, code: 'VIII', title: 'URBS OBSESSA', subtitle: 'La Ville Assiégée - Boss : Turris Ambulans', biome: 'siege', music: 'arx',
      desc: 'Remparts et ruelles sous le tir des catapultes. La tour de siège décoche haut puis bas : sautez, puis baissez-vous.',
      cages: 4, difficulty: '★★★★☆'
    },
    {
      id: 9, code: 'IX', title: 'CATACUMBAE', subtitle: 'Sous la Ville Éternelle - Boss : Draco Subterraneus', biome: 'crypt', music: 'fornax',
      desc: 'Galeries basses à la lueur des torches. Au fond, le dragon charge et crache le feu : sautez par-dessus.',
      cages: 4, difficulty: '★★★★★'
    }
  );

  // Order of the campaign on screen; the arena stays last.
  const ORDER = [0, 1, 2, 3, 4, 6, 7, 8, 9, ARENA_ID];

  // One captive of each province is a hero of Christendom: he gives two special charges to every hero.
  const CHAMPIONS = {
    6: 'DON JUAN D’AUTRICHE',
    7: 'ROLAND DE RONCEVAUX',
    8: 'JEANNE D’ARC',
    9: 'SAINT GEORGES'
  };

  /* ------------------------------------------------------------------ level building */

  function base(levelId, cols) {
    const map = new TileMap(cols, ROWS, CAMPAIGN_LEVELS[levelId].biome);
    const fill = (c0, c1, r0, r1, type) => {
      for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) map.set(c, r, type);
    };
    const level = { map, enemies: [], props: [], cages: [], checkpoints: [], groundY: GROUND, isArena: false };
    const foe = (type, c, r = GROUND) => level.enemies.push(new Enemy(c * T, r * T, type));
    const cage = (c, r = GROUND) => level.cages.push(new Cage(c * T, r * T));
    const champion = (c, r = GROUND) => { cage(c, r); level.cages[level.cages.length - 1].champion = CHAMPIONS[levelId]; };
    const flag = (c, r = GROUND) => level.checkpoints.push(new Checkpoint(c * T, r * T));
    const barrel = (c, r = GROUND, type = 'barrel') => level.props.push(new HazardProp(c * T, r * T, type));
    const walls = () => { fill(0, 1, 0, ROWS - 1, 6); fill(cols - 2, cols - 1, 0, ROWS - 1, 6); };
    const finish = (bossCol, config) => {
      level.boss = new Boss(bossCol * T, GROUND * T, config);
      level.boss.homeX = bossCol * T;
      level.heli = new ExtractionHeli((cols - 9) * T, GROUND * T);
      // Blasts dig three tiles at most: deeper is bedrock, so no hero can be trapped in a crater.
      for (let c = 0; c < cols; c++) {
        let top = 0;
        while (top < ROWS && map.get(c, top) !== 1) top++;
        // Under a vault the first dirt row is the floor, not the ceiling (the vault is rock).
        for (let r = top + 3; r < ROWS; r++) if (map.get(c, r) !== 0) map.set(c, r, 6);
      }
      walls();
      return level;
    };
    return { level, fill, foe, cage, champion, flag, barrel, finish };
  }

  // VI: a line of galleys over deadly water. Gaps are three or four tiles wide.
  function sea() {
    const b = base(6, 214);
    const decks = [[2, 22], [26, 44], [48, 62], [66, 86], [90, 104], [108, 128], [132, 146], [150, 166], [170, 213]];
    decks.forEach(([c0, c1], i) => {
      b.fill(c0, c1, GROUND, GROUND, 3);                 // deck planks, destructible
      b.fill(c0, c1, GROUND + 1, GROUND + 2, 6);         // the keel holds: no hole can be dug into the sea
      if (i > 0 && i < 8) {
        const mid = Math.floor((c0 + c1) / 2);
        b.fill(mid - 3, mid + 3, GROUND - 3, GROUND - 3, 5);  // upper deck
        if (i % 2) b.fill(mid - 1, mid + 1, GROUND - 6, GROUND - 6, 5); // crow's nest
      }
    });
    b.foe('grunt', 14); b.foe('hillardum', 18); b.barrel(12);
    b.foe('grunt', 34); b.foe('sniper', 37, GROUND - 3); b.foe('grenadier', 41); b.barrel(31);
    b.foe('crux_joachimus', 54); b.foe('drone', 58, GROUND - 8); b.foe('shield', 60);
    b.foe('pyro', 74); b.foe('grenadier', 77, GROUND - 3); b.foe('grunt', 82); b.foe('sniper', 76, GROUND - 6); b.barrel(80, GROUND, 'canister');
    b.foe('praetorian', 97); b.foe('drone', 100, GROUND - 8); b.foe('grunt', 102);
    b.foe('shield', 118); b.foe('sniper', 119, GROUND - 3); b.foe('crux_joachimus', 124); b.foe('grenadier', 126); b.barrel(116);
    b.foe('pyro', 140); b.foe('drone', 137, GROUND - 8); b.foe('praetorian', 144);
    b.foe('shield', 158); b.foe('grenadier', 160, GROUND - 3); b.foe('grunt', 164); b.barrel(155);
    b.cage(19, GROUND); b.cage(76, GROUND - 3); b.champion(139, GROUND - 3); b.cage(176);
    b.flag(50); b.flag(110); b.flag(172);
    b.barrel(182); b.barrel(206, GROUND, 'canister');
    return b.finish(198, { name: 'LEVIATHAN', style: 'leviathan', hp: 1500 });
  }

  // VII: a mountain pass, climbing by steps of two or three tiles, with chasms.
  function alps() {
    const b = base(7, 218);
    // [first column, last column, surface row]; a gap between two entries is a chasm.
    const ground = [
      [2, 20, 18], [21, 30, 16], [31, 40, 14], [41, 52, 12],
      [56, 70, 12], [71, 80, 15], [81, 94, 18],
      [98, 108, 16], [109, 118, 13], [119, 130, 11],
      [134, 146, 13], [147, 158, 16], [159, 213, 18]
    ];
    ground.forEach(([c0, c1, row]) => {
      b.fill(c0, c1, row, row, 1);
      b.fill(c0, c1, row + 1, ROWS - 2, 2);
      b.fill(c0, c1, ROWS - 1, ROWS - 1, 6);
    });
    b.fill(62, 66, 9, 9, 5); b.fill(86, 91, 15, 15, 5); b.fill(123, 127, 8, 8, 5); b.fill(178, 184, 15, 15, 5); b.fill(194, 200, 15, 15, 5);
    b.foe('grunt', 16); b.foe('crux_joachimus', 27, 16); b.foe('sniper', 37, 14); b.foe('grenadier', 47, 12); b.foe('drone', 45, 7);
    b.foe('shield', 64, 12); b.foe('sniper', 64, 9); b.foe('grunt', 76, 15); b.foe('pyro', 88); b.foe('drone', 90, 11); b.foe('hillardum', 93);
    b.foe('praetorian', 104, 16); b.foe('crux_joachimus', 114, 13); b.foe('grenadier', 127, 11); b.foe('sniper', 125, 8);
    b.foe('shield', 141, 13); b.foe('drone', 139, 7); b.foe('pyro', 154, 16); b.foe('praetorian', 164); b.foe('grenadier', 170); b.foe('crux_joachimus', 173);
    b.barrel(34, 14); b.barrel(68, 12, 'canister'); b.barrel(102, 16); b.barrel(144, 13); b.barrel(168);
    b.cage(64, 9); b.cage(88, 15); b.champion(125, 8); b.cage(166);
    b.flag(58, 12); b.flag(100, 16); b.flag(161);
    b.barrel(182); b.barrel(208, 18, 'canister');
    return b.finish(196, { name: 'GIGAS ALPIUM', style: 'gigas', hp: 1700 });
  }

  // VIII: streets and ramparts. Houses are hollow, their walls can be blown up.
  function siege() {
    const b = base(8, 220);
    b.fill(2, 217, GROUND, GROUND, 1);
    b.fill(2, 217, GROUND + 1, ROWS - 2, 2);
    b.fill(2, 217, ROWS - 1, ROWS - 1, 6);
    // Houses: a roof to walk on, a doorway three tiles high, steps on the left.
    [[20, 6], [46, 8], [86, 6], [112, 8], [146, 6]].forEach(([c, h], i) => {
      b.fill(c, c + 9, GROUND - h, GROUND - h, 5);
      b.fill(c, c, GROUND - h + 1, GROUND - 4, 3);
      b.fill(c + 9, c + 9, GROUND - h + 1, GROUND - 1, 3);
      b.fill(c - 3, c - 2, GROUND - 3, GROUND - 3, 5);
      if (h > 6) b.fill(c - 6, c - 5, GROUND - 6, GROUND - 6, 5);
      b.foe(i % 2 ? 'sniper' : 'grenadier', c + 5, GROUND - h);
      b.foe(i % 2 ? 'praetorian' : 'shield', c + 5);
      b.barrel(c + 2, GROUND, i % 2 ? 'canister' : 'barrel');
    });
    // Ramparts: a thick wall with scaffolds to climb over (or blow through).
    [70, 134].forEach((c) => {
      b.fill(c, c + 3, GROUND - 6, GROUND - 1, 4);
      b.fill(c - 4, c - 3, GROUND - 3, GROUND - 3, 5);
      b.foe('sniper', c + 2, GROUND - 6);
      b.foe('drone', c - 6, GROUND - 9);
    });
    b.foe('grunt', 14); b.foe('hillardum', 36); b.foe('grunt', 40); b.foe('pyro', 62); b.foe('crux_joachimus', 80); b.foe('grunt', 100);
    b.foe('pyro', 106); b.foe('praetorian', 128); b.foe('crux_joachimus', 140); b.foe('shield', 164); b.foe('grenadier', 168); b.foe('drone', 162, GROUND - 8);
    b.cage(25, GROUND - 6); b.cage(91, GROUND - 6); b.champion(117, GROUND - 8); b.cage(160);
    b.flag(66); b.flag(130); b.flag(172);
    b.fill(182, 188, GROUND - 3, GROUND - 3, 5);
    b.barrel(178); b.barrel(212, GROUND, 'canister');
    return b.finish(202, { name: 'TURRIS AMBULANS', style: 'turris', hp: 1900 });
  }

  // IX: low galleries under a stone vault; the last hall opens to the sky for the helicopter.
  function crypt() {
    const b = base(9, 222);
    b.fill(2, 219, GROUND, GROUND, 1);
    b.fill(2, 219, GROUND + 1, ROWS - 2, 2);
    b.fill(2, 219, ROWS - 1, ROWS - 1, 6);
    b.fill(2, 176, 0, GROUND - 8, 2);                    // vault: seven tiles of air
    // Low passages (four tiles of air) between the halls, hanging ledges inside the halls.
    [[30, 38], [66, 74], [104, 112], [142, 150]].forEach(([c0, c1]) => b.fill(c0, c1, GROUND - 7, GROUND - 5, 2));
    [[16, 22], [46, 56], [82, 94], [120, 132], [156, 168]].forEach(([c0, c1]) => b.fill(c0, c1, GROUND - 3, GROUND - 3, 5));
    // Ossuary walls to destroy or to jump.
    [26, 62, 100, 138].forEach((c) => b.fill(c, c + 1, GROUND - 3, GROUND - 1, 3));
    b.foe('grunt', 18); b.foe('crux_joachimus', 22); b.foe('shield', 34); b.foe('sniper', 50, GROUND - 3); b.foe('pyro', 54);
    b.foe('drone', 58, GROUND - 5); b.foe('crux_joachimus', 60); b.foe('praetorian', 70); b.foe('grenadier', 86, GROUND - 3); b.foe('shield', 90);
    b.foe('pyro', 96); b.foe('crux_joachimus', 108); b.foe('sniper', 126, GROUND - 3); b.foe('praetorian', 124); b.foe('drone', 130, GROUND - 5);
    b.foe('shield', 146); b.foe('crux_joachimus', 154); b.foe('praetorian', 162, GROUND - 3); b.foe('pyro', 166); b.foe('grenadier', 172);
    b.barrel(20); b.barrel(52); b.barrel(92, GROUND, 'canister'); b.barrel(122); b.barrel(164);
    b.cage(19, GROUND - 3); b.cage(88, GROUND - 3); b.champion(126); b.cage(160, GROUND - 3);
    b.flag(42); b.flag(116); b.flag(176);
    b.fill(186, 192, GROUND - 4, GROUND - 4, 5); b.fill(206, 211, GROUND - 4, GROUND - 4, 5);
    b.barrel(182); b.barrel(214, GROUND, 'canister');
    return b.finish(202, { name: 'DRACO SUBTERRANEUS', style: 'draco', hp: 2100 });
  }

  const BUILDERS = { 6: sea, 7: alps, 8: siege, 9: crypt };
  const originalBuild = LevelBuilder.build;
  LevelBuilder.build = (levelId) => (BUILDERS[levelId] ? BUILDERS[levelId]() : originalBuild(levelId));

  const originalOpen = Cage.prototype.open;
  Cage.prototype.open = function (game) {
    if (this.opened) return;
    originalOpen.call(this, game);
    if (!this.champion) return;
    for (const p of game.players) if (!p.dead) p.specialAmmo = Math.min(5, p.specialAmmo + 2);
    game.showBanner(`${this.champion} rejoint la légion : deux spéciaux de plus !`, 3.5);
  };

  /* ------------------------------------------------------------------ bosses */

  const STYLES = ['leviathan', 'gigas', 'turris', 'draco'];
  const shot = (game, x, y, vx, vy, extra) => game.projectiles.push(new Projectile(Object.assign(
    { x, y, vx, vy, owner: 'enemy', damage: 20, color: '#EF4444', radius: 4, life: 1.8 }, extra)));

  const originalUpdate = Boss.prototype.update;
  Boss.prototype.update = function (dt, game) {
    if (!STYLES.includes(this.bossStyle)) return originalUpdate.call(this, dt, game);
    if (this.dead) return;
    this.anim += dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    const targets = game.players.filter(pl => !pl.dead && !pl.inHeli);
    if (!targets.length) return;
    let p = targets[0];
    for (const pl of targets) if (Math.abs(pl.x - this.x) < Math.abs(p.x - this.x)) p = pl;
    // A shot from far away also wakes the boss (takeDamage sets `activated`): the set-up must still run.
    if (!this.woken) {
      if (!this.activated && Math.abs(p.x - this.x) >= 380) return;
      this.activated = true;
      this.woken = true;
      this.clock = 0;
      this.pattern = 0;
      this.charge = 0;
      this.windup = 0;
      game.sound.setTrack('furor');
      game.floatingTexts.push(new FloatingText(this.x, this.y - 90, `BOSS : ${this.name} !`, '#EF4444'));
    }
    const angry = this.hp < this.maxHp * 0.5;
    this.facing = this.charge > 0 ? this.chargeDir : (p.x >= this.x ? 1 : -1);
    this.attackTimer -= dt;
    BEHAVIOUR[this.bossStyle].call(this, dt, game, p, angry);
    if (this.submerged) return;
    const top = this.bossStyle === 'draco' ? 40 : 58;    // the dragon is low enough to be jumped over
    for (const pl of targets) {
      if (Math.abs(pl.x - this.x) < 26 && pl.y > this.y - top && pl.y - pl.h < this.y) pl.hurt(game);
    }
  };

  // Walk towards the hero without ever leaving the boss ground, nor camping the flag.
  function walk(boss, dt, game, p, speed) {
    if (Math.abs(p.x - boss.x) < 70) return;
    const min = Math.max(boss.homeX - 330, game.spawnPoint.x + 90);
    boss.x = Math.max(Math.min(min, boss.homeX), Math.min(boss.homeX + 120, boss.x + boss.facing * speed * dt));
  }

  const BEHAVIOUR = {
    // Surfaces and dives. Surfaced: a fan of water orbs, then a jet at head height (crouch).
    leviathan(dt, game, p, angry) {
      const cycle = angry ? 5.4 : 6.6;
      this.clock = (this.clock + dt) % cycle;
      const under = this.clock > cycle - 1.6;
      if (this.submerged && !under) {
        this.x = this.homeX - Math.floor(Math.random() * 4) * 40;
        game.sound.sfxExplosion(false);
        game.spawnDebris(this.x, this.y - 6, '#7DD3FC', 24);
      }
      this.submerged = under;
      if (under || this.attackTimer > 0) return;
      this.attackTimer = angry ? 1.25 : 1.7;
      this.pattern++;
      game.sound.sfxShoot('arc');
      if (this.pattern % 2) {
        const dist = Math.abs(p.x - this.x);
        for (let i = -1; i <= 1; i++) {
          shot(game, this.x + this.facing * 20, this.y - 56, this.facing * Math.max(60, dist * 0.85 + i * 55), -300,
            { gravity: 600, color: '#38BDF8', radius: 5, life: 2.2 });
        }
      } else {
        for (let i = 0; i < 4; i++) {
          game.schedule(i * 0.09, () => { if (!this.dead) shot(game, this.x + this.facing * 26, this.y - 23, this.facing * 310, 0, { color: '#BAE6FD' }); });
        }
      }
    },
    // Slow walk; raises its club, then stamps: a shockwave on each side (jump) and a boulder.
    gigas(dt, game, p, angry) {
      if (this.windup > 0) {
        this.windup -= dt;
        if (this.windup > 0) return;
        game.addShake(12);
        game.sound.sfxExplosion(true);
        for (const dir of [-1, 1]) {
          for (let i = 0; i < 2; i++) shot(game, this.x + dir * 30, this.y - 6, dir * (230 - i * 25), 0, { color: '#E2E8F0', radius: 5, life: 1.6 });
        }
        shot(game, this.x, this.y - 70, this.facing * Math.min(300, Math.abs(p.x - this.x)), -320,
          { gravity: 620, explosive: true, expRadius: 46, color: '#94A3B8', radius: 8, life: 2.2 });
        return;
      }
      walk(this, dt, game, p, angry ? 52 : 36);
      if (this.attackTimer <= 0) {
        this.attackTimer = angry ? 2.1 : 2.8;
        this.windup = 0.7;
      }
    },
    // Siege tower: volleys alternately low (jump) and high (crouch), and soldiers at two thirds and one third.
    turris(dt, game, p, angry) {
      walk(this, dt, game, p, 18);
      const wave = this.hp < this.maxHp / 3 ? 2 : (this.hp < this.maxHp * 2 / 3 ? 1 : 0);
      if (wave > (this.wave || 0)) {
        this.wave = wave;
        game.showBanner('LA TOUR VOMIT SES SOLDATS !', 2.5);
        game.enemies.push(new Enemy(this.x - 30, this.y, 'grunt'), new Enemy(this.x + 30, this.y, wave === 2 ? 'praetorian' : 'crux_joachimus'));
      }
      if (this.attackTimer > 0) return;
      this.attackTimer = angry ? 1.3 : 1.8;
      this.pattern++;
      const low = this.pattern % 2 === 0;
      game.sound.sfxShoot('rail');
      for (let i = 0; i < 3; i++) {
        game.schedule(i * 0.14, () => {
          if (!this.dead) shot(game, this.x + this.facing * 30, this.y - (low ? 9 : 24), this.facing * 320, 0, { color: low ? '#F97316' : '#FDE047' });
        });
      }
    },
    // Dragon: snorts, then charges (jump over); at rest it breathes fire at short range.
    draco(dt, game, p, angry) {
      if (this.charge > 0) {
        this.charge -= dt;
        const min = Math.max(this.homeX - 340, game.spawnPoint.x + 60);
        this.x = Math.max(min, Math.min(this.homeX + 140, this.x + this.chargeDir * 300 * dt));
        return;
      }
      if (this.windup > 0) {
        this.windup -= dt;
        if (this.windup <= 0) {
          this.charge = 1.0;
          this.chargeDir = p.x >= this.x ? 1 : -1;
          game.addShake(8);
        }
        return;
      }
      if (this.attackTimer <= 0) {
        this.attackTimer = angry ? 2.3 : 3.1;
        this.windup = 0.65;
        game.floatingTexts.push(new FloatingText(this.x, this.y - 74, 'GRRR !', '#F97316'));
        game.sound.playTone(90, 'sawtooth', 0.4, 0.2, 40);
        return;
      }
      walk(this, dt, game, p, 24);
      this.breath = (this.breath || 0) - dt;
      if (this.breath <= 0 && Math.abs(p.x - this.x) < 190) {
        this.breath = 0.12;
        shot(game, this.x + this.facing * 34, this.y - 26, this.facing * (230 + Math.random() * 50), (Math.random() - 0.5) * 50,
          { damage: 10, color: '#F97316', radius: 5, life: 0.6 });
      }
    }
  };

  const originalDamage = Boss.prototype.takeDamage;
  Boss.prototype.takeDamage = function (dmg, game) {
    if (this.submerged) return;
    originalDamage.call(this, dmg, game);
  };

  const originalRender = Boss.prototype.render;
  Boss.prototype.render = function (ctx) {
    if (this.submerged && !this.dead) {
      // Only the bubbles show where the beast is.
      ctx.fillStyle = 'rgba(186, 230, 253, 0.7)';
      for (let i = 0; i < 7; i++) ctx.fillRect(this.x - 30 + i * 10, this.y - 6 - ((this.anim * 40 + i * 9) % 18), 4, 4);
      return;
    }
    originalRender.call(this, ctx);
  };

  const rect = (ctx, color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };

  const SPRITES = {
    leviathan(ctx, b) {
      const sway = Math.sin(b.anim * 3) * 3;
      rect(ctx, '#0E7490', -30, -16, 60, 16);
      rect(ctx, '#155E75', -16 + sway, -40, 26, 28);
      rect(ctx, '#0E7490', -6 + sway, -60, 26, 24);
      rect(ctx, '#155E75', 0 + sway, -66, 34, 16);
      rect(ctx, '#67E8F9', -2 + sway, -34, 8, 18);
      for (let i = 0; i < 4; i++) rect(ctx, '#F3AF21', -20 + sway + i * 3, -54 + i * 12, 8, 5);
      rect(ctx, '#FDE047', 20 + sway, -62, 6, 5);
      rect(ctx, '#FFF', 22 + sway, -52, 3, 5);
      rect(ctx, '#FFF', 29 + sway, -52, 3, 5);
    },
    gigas(ctx, b) {
      const stride = Math.sin(b.anim * 5) * 4;
      const up = b.windup > 0 ? -18 : 0;
      rect(ctx, '#44403C', -20 + stride, -22, 14, 22);
      rect(ctx, '#44403C', 6 - stride, -22, 14, 22);
      rect(ctx, '#78716C', -26, -56, 52, 36);
      rect(ctx, '#E2E8F0', -28, -58, 56, 8);
      rect(ctx, '#C9A27E', -12, -74, 24, 18);
      rect(ctx, '#E2E8F0', -12, -62, 24, 9);
      rect(ctx, '#111827', 4, -70, 5, 4);
      rect(ctx, '#5B3A1E', 24, -56 + up, 10, 40);
      rect(ctx, '#475569', 20, -70 + up, 18, 18);
    },
    turris(ctx, b) {
      rect(ctx, '#292524', -30, -10, 14, 10);
      rect(ctx, '#292524', 16, -10, 14, 10);
      rect(ctx, '#78350F', -32, -66, 64, 58);
      rect(ctx, '#92400E', -28, -62, 56, 4);
      rect(ctx, '#92400E', -28, -40, 56, 4);
      for (let i = -32; i <= 22; i += 18) rect(ctx, '#78350F', i, -76, 10, 10);
      const lit = b.attackTimer < 0.4 ? '#FDE047' : '#111827';
      rect(ctx, lit, 12, -30, 16, 6);
      rect(ctx, lit, 12, -14, 16, 6);
      rect(ctx, '#C82333', -2, -90, 3, 16);
      rect(ctx, '#C82333', 1, -90, 16, 9);
    },
    draco(ctx, b) {
      const flap = Math.sin(b.anim * 8) * 6;
      const hot = b.windup > 0;
      rect(ctx, '#14532D', -40, -14, 20, 8);
      rect(ctx, '#166534', -26, -30, 46, 22);
      rect(ctx, '#991B1B', -18, -46 - flap, 24, 18);
      rect(ctx, '#166534', 14, -44, 14, 22);
      rect(ctx, hot ? '#DC2626' : '#166534', 20, -52, 22, 14);
      rect(ctx, '#FDE047', 32, -48, 5, 4);
      rect(ctx, '#FACC15', -18, -12, 36, 5);
      rect(ctx, '#14532D', -20, -8, 10, 8);
      rect(ctx, '#14532D', 10, -8, 10, 8);
      if (hot) rect(ctx, '#F97316', 42, -46, 8, 6);
    }
  };

  const originalDrawBoss = PixelRenderer.drawBoss;
  PixelRenderer.drawBoss = (ctx, boss) => {
    const sprite = SPRITES[boss.bossStyle];
    if (!sprite) return originalDrawBoss.call(PixelRenderer, ctx, boss);
    ctx.save();
    ctx.translate(Math.round(boss.x), Math.round(boss.y));
    if (boss.hitFlash > 0) ctx.filter = 'brightness(2.2)';
    ctx.scale(boss.facing, 1);
    sprite(ctx, boss);
    ctx.restore();
  };

  /* ------------------------------------------------------------------ hazards of the road */

  // Falling rocks (VII) and catapult shots (VIII): a red mark, then the impact. None during the boss fight.
  const HAZARDS = { 7: { every: 4.2, color: '#CBD5E1' }, 8: { every: 3.4, color: '#F97316' } };
  const WARNING = 1.1;

  function updateHazard(game, dt) {
    const rule = HAZARDS[game.selectedLevel];
    game.marks = game.marks || [];
    for (const m of game.marks) {
      m.left -= dt;
      if (m.left <= 0 && !m.fired) {
        m.fired = true;
        game.projectiles.push(new Projectile({
          x: m.x, y: Math.max(8, m.y - 300), vx: 0, vy: 620,
          owner: 'enemy', damage: 20, explosive: true, expRadius: 40, color: m.color, radius: 7, life: 1.2
        }));
      }
    }
    game.marks = game.marks.filter(m => m.left > -0.45);
    if (!rule || (game.boss && (game.boss.activated || game.boss.dead))) return;
    game.hazardClock = (game.hazardClock || 0) + dt;
    if (game.hazardClock < rule.every) return;
    game.hazardClock = 0;
    for (const p of game.players) {
      if (p.dead) continue;
      const x = p.x + p.facing * 70 + (Math.random() - 0.5) * 60;
      const c = Math.floor(x / T);
      let r = 2;
      while (r < game.map.rows && !game.map.isSolid(c, r) && !game.map.isPlatform(c, r)) r++;
      if (r < game.map.rows) game.marks.push({ x, y: r * T, left: WARNING, color: rule.color });
    }
  }

  const originalStart = Game.prototype.startMission;
  Game.prototype.startMission = function (levelId) {
    this.marks = [];
    this.hazardClock = 0;
    originalStart.call(this, levelId);
  };

  const originalGameUpdate = Game.prototype.update;
  Game.prototype.update = function (dt) {
    // Same conditions as a running frame of the engine: nothing falls under a menu or during a hit-stop.
    if (this.state === 'playing' && !window.Salle.isOpen() && this.hitStopTimer <= 0) updateHazard(this, dt);
    originalGameUpdate.call(this, dt);
  };

  /* ------------------------------------------------------------------ scenery */

  const originalBackground = Game.prototype.renderBackground;
  Game.prototype.renderBackground = function (ctx, w, h) {
    const biome = this.map && this.state !== 'versus' && this.state !== 'versus_over' ? this.map.biome : '';
    if (!['sea', 'alps', 'siege', 'crypt'].includes(biome)) return originalBackground.call(this, ctx, w, h);
    const st = BIOME_STYLES[biome];
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, st.skyTop);
    sky.addColorStop(1, st.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    const shift = (this.camera.x * 0.25) % 220;
    for (let x = -shift - 220; x < w + 220; x += 220) {
      if (biome === 'sea') {
        rect(ctx, 'rgba(255,255,255,0.14)', x + 20, h * 0.62, 80, 3);
        rect(ctx, 'rgba(255,255,255,0.10)', x + 130, h * 0.72, 60, 3);
        rect(ctx, 'rgba(9,24,59,0.5)', x + 90, h * 0.30, 4, h * 0.3);
        rect(ctx, 'rgba(236,230,216,0.22)', x + 62, h * 0.33, 60, h * 0.16);
      } else if (biome === 'alps') {
        for (const [dx, top, half] of [[0, 0.30, 130], [120, 0.45, 100]]) {
          ctx.fillStyle = 'rgba(30,58,92,0.45)';
          ctx.beginPath();
          ctx.moveTo(x + dx - half, h); ctx.lineTo(x + dx, h * top); ctx.lineTo(x + dx + half, h);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.beginPath();
          ctx.moveTo(x + dx - 20, h * top + (h - h * top) * 20 / half); ctx.lineTo(x + dx, h * top);
          ctx.lineTo(x + dx + 20, h * top + (h - h * top) * 20 / half);
          ctx.fill();
        }
      } else if (biome === 'siege') {
        rect(ctx, 'rgba(12,6,14,0.55)', x, h * 0.48, 60, h * 0.52);
        rect(ctx, 'rgba(12,6,14,0.55)', x + 90, h * 0.60, 110, h * 0.40);
        rect(ctx, 'rgba(249,115,22,0.55)', x + 22, h * 0.54, 8, 12);
        rect(ctx, 'rgba(249,115,22,0.35)', x + 120 + Math.sin(this.missionTime * 6 + x) * 3, h * 0.57, 18, h * 0.03);
      } else {
        ctx.strokeStyle = 'rgba(168,149,122,0.18)';
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.arc(x + 110, h * 0.55, 80, Math.PI, 0);
        ctx.lineTo(x + 190, h);
        ctx.moveTo(x + 30, h * 0.55); ctx.lineTo(x + 30, h);
        ctx.stroke();
        rect(ctx, '#F59E0B', x + 106, h * 0.56 + Math.sin(this.missionTime * 9 + x) * 2, 7, 10);
        rect(ctx, '#57534E', x + 107, h * 0.56 + 10, 5, 16);
      }
    }
  };

  const originalRender2 = Game.prototype.render;
  Game.prototype.render = function () {
    originalRender2.call(this);
    if (!this.map || (this.state !== 'playing' && this.state !== 'paused')) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const zoom = this.camera.zoom;
    if (this.map.biome === 'sea') {
      const y = ((GROUND + 1) * T + 10 - this.camera.y) * zoom;
      if (y < h) {
        rect(ctx, 'rgba(8,47,73,0.72)', 0, y, w, h - y);
        for (let x = -((this.camera.x * zoom + this.missionTime * 30) % 60); x < w; x += 60) rect(ctx, 'rgba(186,230,253,0.55)', x, y, 30, 3);
        this.renderHUD(ctx, w, h);
      }
    }
    if (this.marks && this.marks.length) {
      for (const m of this.marks) {
        if (m.fired) continue;
        const x = (m.x - this.camera.x) * zoom;
        const y = (m.y - this.camera.y) * zoom;
        const blink = Math.floor(m.left * 10) % 2 ? '#EF4444' : '#FDE047';
        rect(ctx, blink, x - 16, y - 4, 32, 4);
        rect(ctx, blink, x - 2, y - 30, 4, 16);
        rect(ctx, blink, x - 2, y - 11, 4, 4);
      }
    }
    if (this.map.biome === 'crypt') {
      const heroes = this.players.filter(p => !p.dead);
      if (!heroes.length) return;
      const x = heroes.reduce((s, p) => s + (p.x - this.camera.x) * zoom, 0) / heroes.length;
      const y = heroes.reduce((s, p) => s + (p.y - 20 - this.camera.y) * zoom, 0) / heroes.length;
      const reach = Math.max(w, h);
      const dark = ctx.createRadialGradient(x, y, reach * 0.18, x, y, reach * 0.62);
      dark.addColorStop(0, 'rgba(0,0,0,0)');
      dark.addColorStop(1, 'rgba(0,0,0,0.72)');
      ctx.fillStyle = dark;
      ctx.fillRect(0, 0, w, h);
      this.renderHUD(ctx, w, h);
    }
  };

  window.FraterProvinces = { ORDER, CHAMPIONS };
})();
