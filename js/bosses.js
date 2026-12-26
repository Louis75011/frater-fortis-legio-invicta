// Bosses of levels I to IV: each has its own shot, its own announced move and a second phase under half health.
// Loaded after provinces.js. Kassandrum and the bosses of the provinces keep their own behaviour.
(function () {
  'use strict';

  const T = TILE_SIZE;
  const shot = (game, x, y, vx, vy, extra) => game.projectiles.push(new Projectile(Object.assign(
    { x, y, vx, vy, owner: 'enemy', damage: 20, color: '#EF4444', radius: 4, life: 1.8 }, extra)));
  const say = (game, boss, text, color) => game.floatingTexts.push(new FloatingText(boss.x, boss.y - 108, text, color));
  const rect = (ctx, color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
  const groundOf = (game) => game.groundY * T;

  // A danger zone: announced for `warn` seconds, then harmful for `live` seconds. It may move (vx).
  const zone = (boss, kind, x, y, w, h, warn, live, extra) =>
    boss.zones.push(Object.assign({ kind, x, y, w, h, warn, live, age: 0, vx: 0 }, extra));

  const reach = (boss, game) => [Math.max(boss.homeX - 330, game.spawnPoint.x + 90), boss.homeX + 140];
  const clamp = (v, a, b) => Math.max(Math.min(a, b), Math.min(b, v));

  function walk(boss, dt, game, p, speed) {
    if (Math.abs(p.x - boss.x) < 80) return;
    const [min, max] = reach(boss, game);
    boss.x = clamp(boss.x + boss.facing * speed * dt, Math.min(min, boss.homeX), max);
  }

  const PHASE_CRY = {
    ferreus: 'CENTURIO FERREUS : « DOUBLE VOLÉE ! »',
    vipera: 'CENTURIO VIPERA : « DEUX PASSAGES ! »',
    ignis: 'IGNIS COLOSSUS ÉCLATE : LE SOL S’OUVRE DES DEUX CÔTÉS !',
    machina: 'MACHINA BELLI ARME SON RAYON !'
  };

  /* ---------------- one behaviour per boss ---------------- */

  const BEHAVIOUR = {
    // Heavy ballista bolt at head height (crouch). Announced move: raises his standard, then pila fall
    // on red marks (leave them). Second phase: two waves, then a bolt along the ground (jump).
    ferreus(dt, game, p, angry) {
      if (this.windup > 0) {
        this.windup -= dt;
        if (this.windup <= 0) {
          const ground = groundOf(game);
          const offsets = angry ? [0, -76, 76, -152, 152] : [0, -84, 84];
          const rain = (delay) => offsets.forEach((dx) => zone(this, 'pilum', p.x + dx + delay * 40 * p.facing, ground, 22, 120, 0.75 + delay, 0.18));
          rain(0);
          if (angry) {
            game.schedule(0.65, () => {
              if (this.dead) return;
              offsets.forEach((dx) => zone(this, 'pilum', p.x + dx + 38, ground, 22, 120, 0.75, 0.18));
            });
            game.schedule(1.9, () => {
              if (!this.dead) shot(game, this.x + this.facing * 30, this.y - 9, this.facing * 280, 0, { color: '#FDE047', radius: 5 });
            });
          }
          game.sound.sfxShoot('rocket');
          this.attackTimer = angry ? 2.9 : 2.0;
        }
        return;
      }
      walk(this, dt, game, p, angry ? 46 : 32);
      if (this.attackTimer > 0) return;
      this.turn++;
      if (this.turn % 3 === 0) {
        this.windup = 0.8;
        say(game, this, 'PILA !', '#FDE047');
        game.sound.playTone(180, 'square', 0.35, 0.18, 360);
        return;
      }
      this.attackTimer = angry ? 1.4 : 1.8;
      game.sound.sfxShoot('rail');
      shot(game, this.x + this.facing * 36, this.y - 23, this.facing * 340, 0, { color: '#CBD5E1', radius: 5, damage: 25 });
    },

    // Aimed bursts from above. Announced move: goes to one side, drops to head height behind a red line,
    // then sweeps across: crouch. Second phase: comes back for a second pass.
    vipera(dt, game, p, angry) {
      const ground = groundOf(game);
      const altitude = ground - 4 * T + Math.sin(this.anim * 2.5) * 22;
      const [min, max] = reach(this, game);
      if (this.sweep) {
        const s = this.sweep;
        this.x += s.dir * 320 * dt;
        this.facing = s.dir;
        if ((s.dir > 0 && this.x >= s.to) || (s.dir < 0 && this.x <= s.to)) {
          this.x = s.to;
          this.sweep = null;
          if (s.passes > 1) this.dive(game, p, 1, 0.6);
          else this.attackTimer = 1.6;
        }
        return;
      }
      if (this.plan) {
        const plan = this.plan;
        plan.left -= dt;
        this.x += (plan.from - this.x) * Math.min(1, dt * 6);
        this.y += (ground - this.y) * Math.min(1, dt * 7);
        this.facing = plan.dir;
        if (plan.left <= 0) {
          this.x = plan.from;
          this.y = ground;
          this.sweep = { dir: plan.dir, to: plan.to, passes: plan.passes };
          this.plan = null;
          game.sound.sfxShoot('rocket');
          game.addShake(6);
        }
        return;
      }
      this.y += (altitude - this.y) * Math.min(1, dt * 3);
      walk(this, dt, game, p, 70);
      if (this.attackTimer > 0) return;
      this.turn++;
      if (this.turn % 3 === 0) {
        this.dive(game, p, angry ? 2 : 1, 1.0);
        return;
      }
      this.attackTimer = angry ? 1.3 : 1.7;
      for (let i = 0; i < (angry ? 6 : 4); i++) {
        game.schedule(i * 0.09, () => {
          if (this.dead || this.plan || this.sweep) return;
          const angle = Math.atan2((p.y - 14) - (this.y - 14), p.x - this.x);
          game.sound.sfxShoot('minigun');
          shot(game, this.x + this.facing * 26, this.y - 14, Math.cos(angle) * 300, Math.sin(angle) * 300, { damage: 15, color: '#A3E635', radius: 3 });
        });
      }
    },

    // Lobbed lava. Announced move: the furnace glows, then geysers break out one after another towards
    // the hero (jump, or stand between two). Second phase: on both sides, with more lava.
    ignis(dt, game, p, angry) {
      if (this.windup > 0) {
        this.windup -= dt;
        if (this.windup <= 0) {
          const ground = groundOf(game);
          const sides = angry ? [1, -1] : [this.facing];
          for (const side of sides) {
            for (let i = 0; i < 7; i++) zone(this, 'geyser', this.x + side * (58 + i * 56), ground, 24, 52, 0.55 + i * 0.16, 0.28);
          }
          game.sound.sfxExplosion(true);
          game.addShake(9);
          this.attackTimer = angry ? 2.4 : 2.6;
        }
        return;
      }
      walk(this, dt, game, p, angry ? 34 : 24);
      if (this.attackTimer > 0) return;
      this.turn++;
      if (this.turn % 3 === 0) {
        this.windup = 0.9;
        say(game, this, 'ERUPTIO !', '#F97316');
        game.sound.playTone(60, 'sawtooth', 0.7, 0.22, 160);
        return;
      }
      this.attackTimer = angry ? 1.4 : 1.9;
      game.sound.sfxShoot('fireball');
      const dist = Math.abs(p.x - this.x);
      for (let i = 0; i < (angry ? 3 : 2); i++) {
        shot(game, this.x + this.facing * 16, this.y - 64, this.facing * Math.max(70, dist * 0.8 + (i - 1) * 60), -250 - i * 30,
          { gravity: 560, color: '#FB923C', radius: 7, life: 2.4 });
      }
    },

    // Cannon shell at head height. Announced move: spins up a scythed wheel that rolls out and comes back
    // (jump twice). Second phase: two wheels, and a ray across the court, low (jump) or high (crouch).
    machina(dt, game, p, angry) {
      if (this.windup > 0) {
        this.windup -= dt;
        if (this.windup <= 0) {
          const ground = groundOf(game);
          if (this.move === 'wheel') {
            const launch = () => {
              if (this.dead) return;
              zone(this, 'wheel', this.x + this.facing * 40, ground, 24, 26, 0, 3.2, { vx: this.facing * 230, turnAt: 1.55 });
              game.sound.sfxShoot('rail');
            };
            launch();
            if (angry) game.schedule(0.75, launch);
            this.attackTimer = angry ? 3.4 : 3.0;
          } else {
            const [y, h] = this.rayLow ? [ground, 13] : [ground - 20, 13];
            zone(this, 'ray', this.x + this.facing * 320, y, 600, h, 0, 0.35);
            game.sound.sfxShoot('arc');
            game.addShake(7);
            this.attackTimer = 1.8;
          }
        }
        return;
      }
      walk(this, dt, game, p, angry ? 36 : 24);
      if (this.attackTimer > 0) return;
      this.turn++;
      if (this.turn % 3 === 0) {
        this.move = 'wheel';
        this.windup = 0.85;
        say(game, this, 'ROTA FALCATA !', '#F87171');
        game.sound.playTone(110, 'sawtooth', 0.8, 0.16, 520);
        return;
      }
      if (angry && this.turn % 3 === 1) {
        this.move = 'ray';
        this.rayLow = !this.rayLow;
        this.windup = 0.9;
        say(game, this, this.rayLow ? 'RAYON BAS : SAUTEZ !' : 'RAYON HAUT : BAISSEZ-VOUS !', '#F87171');
        return;
      }
      this.attackTimer = angry ? 1.3 : 1.7;
      game.sound.sfxShoot('rocket');
      shot(game, this.x + this.facing * 44, this.y - 23, this.facing * 260, 0, { damage: 25, color: '#FDBA74', radius: 7 });
    }
  };

  Boss.prototype.dive = function (game, p, passes, warn) {
    const [min, max] = reach(this, game);
    const dir = p.x >= this.x ? 1 : -1;
    const from = clamp(p.x - dir * 210, min, max);
    const to = clamp(p.x + dir * 190, min, max);
    this.plan = { dir, from, to, passes, left: warn };
    say(game, this, 'PIQUÉ : BAISSEZ-VOUS !', '#FDE047');
    game.sound.playTone(520, 'square', warn * 0.8, 0.12, 140);
  };

  const OWN = Object.keys(BEHAVIOUR);

  function updateZones(boss, dt, game) {
    const players = game.players.filter((pl) => !pl.dead && !pl.inHeli);
    for (const z of boss.zones) {
      z.age += dt;
      if (z.age < z.warn) continue;
      if (z.kind === 'wheel') {
        if (!z.turned && z.age - z.warn > z.turnAt) { z.turned = true; z.vx = -z.vx; }
        z.x += z.vx * dt;
      }
      for (const pl of players) {
        if (Math.abs(pl.x - z.x) < z.w / 2 + pl.w / 2 - 2 && pl.y > z.y - z.h && pl.y - pl.h < z.y - 1) pl.hurt(game);
      }
    }
    boss.zones = boss.zones.filter((z) => z.age < z.warn + z.live);
  }

  const previousUpdate = Boss.prototype.update;
  Boss.prototype.update = function (dt, game) {
    if (!OWN.includes(this.bossStyle)) return previousUpdate.call(this, dt, game);
    if (this.dead) return;
    this.anim += dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    const targets = game.players.filter((pl) => !pl.dead && !pl.inHeli);
    if (!targets.length) return;
    let p = targets[0];
    for (const pl of targets) if (Math.abs(pl.x - this.x) < Math.abs(p.x - this.x)) p = pl;
    if (!this.woken) {
      if (!this.activated && Math.abs(p.x - this.x) >= 380) return;
      this.activated = true;
      this.woken = true;
      this.turn = 0;
      this.windup = 0;
      this.zones = [];
      game.sound.setTrack('furor');
    }
    const angry = this.hp < this.maxHp * 0.5;
    if (angry && !this.enraged) {
      this.enraged = true;
      this.turn = 2;                       // the announced move comes next
      this.attackTimer = Math.min(this.attackTimer, 0.8);
      game.showBanner(PHASE_CRY[this.bossStyle], 2.6);
      game.addShake(10);
      game.sound.playTone(80, 'sawtooth', 0.6, 0.25, 240);
    }
    if (!this.plan && !this.sweep && !(this.windup > 0)) this.facing = p.x >= this.x ? 1 : -1;
    this.attackTimer -= dt;
    BEHAVIOUR[this.bossStyle].call(this, dt, game, p, angry);
    updateZones(this, dt, game);
    // Contact: while it sweeps, the gunship passes above a crouching hero.
    const [top, bottom] = this.sweep ? [44, 20] : [58, 0];
    for (const pl of targets) {
      if (Math.abs(pl.x - this.x) < 26 && pl.y > this.y - top && pl.y - pl.h < this.y - bottom) pl.hurt(game);
    }
  };

  /* ---------------- drawing the announcements ---------------- */

  function drawZone(ctx, z, t) {
    const warning = z.age < z.warn;
    const blink = Math.floor(t * 12) % 2 ? '#EF4444' : '#FDE047';
    if (z.kind === 'pilum') {
      if (warning) {
        rect(ctx, 'rgba(239,68,68,0.16)', z.x - z.w / 2, z.y - z.h, z.w, z.h);
        rect(ctx, blink, z.x - z.w / 2, z.y - 3, z.w, 3);
        // The pilum coming down.
        const fall = z.y - z.h - 140 * (1 - z.age / z.warn);
        rect(ctx, '#D6D3D1', z.x - 1, fall, 3, 30);
        rect(ctx, '#F3AF21', z.x - 3, fall + 30, 7, 6);
      } else {
        rect(ctx, '#D6D3D1', z.x - 2, z.y - 46, 4, 40);
        rect(ctx, '#F3AF21', z.x - 5, z.y - 8, 10, 8);
        rect(ctx, 'rgba(255,243,196,0.5)', z.x - z.w / 2, z.y - 10, z.w, 10);
      }
    } else if (z.kind === 'geyser') {
      if (warning) {
        rect(ctx, blink, z.x - z.w / 2, z.y - 3, z.w, 3);
        for (let i = 0; i < 3; i++) rect(ctx, '#F97316', z.x - 8 + i * 7, z.y - 6 - ((t * 60 + i * 5) % 12), 3, 3);
      } else {
        rect(ctx, '#DC2626', z.x - z.w / 2, z.y - z.h, z.w, z.h);
        rect(ctx, '#F97316', z.x - z.w / 2 + 4, z.y - z.h - 6, z.w - 8, z.h);
        rect(ctx, '#FDE047', z.x - 4, z.y - z.h + 6, 8, z.h - 6);
      }
    } else if (z.kind === 'wheel') {
      ctx.save();
      ctx.translate(z.x, z.y - 14);
      ctx.rotate(z.age * (z.vx >= 0 ? 16 : -16));
      ctx.fillStyle = '#E2E8F0';
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath(); ctx.moveTo(8, -3); ctx.lineTo(19, 1); ctx.lineTo(8, 4); ctx.fill();
      }
      ctx.fillStyle = '#7F1D1D';
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
      rect(ctx, '#F3AF21', -10, -2, 20, 4);
      rect(ctx, '#F3AF21', -2, -10, 4, 20);
      ctx.restore();
    } else if (z.kind === 'ray') {
      rect(ctx, 'rgba(248,113,113,0.55)', z.x - z.w / 2, z.y - z.h - 2, z.w, z.h + 4);
      rect(ctx, '#FEF2F2', z.x - z.w / 2, z.y - z.h + 4, z.w, z.h - 8);
    }
  }

  const previousRender = Boss.prototype.render;
  Boss.prototype.render = function (ctx) {
    previousRender.call(this, ctx);
    if (this.dead || !this.woken || !OWN.includes(this.bossStyle)) return;
    const t = this.anim;
    const x = this.x;
    const y = this.y;
    const blink = Math.floor(t * 12) % 2 ? '#EF4444' : '#FDE047';
    for (const z of this.zones) drawZone(ctx, z, t);
    if (this.bossStyle === 'ferreus' && this.windup > 0) {
      rect(ctx, '#D6D3D1', x - this.facing * 20, y - 120, 4, 70);
      rect(ctx, '#C82333', x - this.facing * 20 - 14, y - 118, 30, 18);
      rect(ctx, '#F3AF21', x - this.facing * 20 - 5, y - 113, 12, 8);
    }
    if (this.bossStyle === 'vipera' && this.plan) {
      const a = Math.min(this.plan.from, this.plan.to);
      const b = Math.max(this.plan.from, this.plan.to);
      const ground = window.legioGame.groundY * T;
      ctx.fillStyle = blink;
      for (let i = a; i < b; i += 18) ctx.fillRect(i, ground - 24, 10, 3);
    }
    if (this.bossStyle === 'ignis' && this.windup > 0) {
      ctx.fillStyle = `rgba(249,115,22,${0.25 + 0.2 * Math.sin(t * 30)})`;
      ctx.beginPath(); ctx.arc(x, y - 36, 46, 0, Math.PI * 2); ctx.fill();
      rect(ctx, '#FDE047', x - 14, y - 44, 28, 14);
    }
    if (this.bossStyle === 'machina' && this.windup > 0) {
      if (this.move === 'ray') {
        const ly = y - (this.rayLow ? 7 : 27);
        ctx.fillStyle = blink;
        for (let i = 24; i < 600; i += 14) ctx.fillRect(x + this.facing * i - 4, ly, 8, 2);
      } else {
        for (let i = 0; i < 8; i++) {
          const a = t * 14 + i * 0.8;
          rect(ctx, i % 2 ? '#FDE047' : '#F97316', x + this.facing * 40 + Math.cos(a) * 17, y - 14 + Math.sin(a) * 17, 4, 4);
        }
      }
    }
  };
})();
