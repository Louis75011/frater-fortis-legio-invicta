// Versus arenas: zone defence and capture the flag, 1v1 or 2v2, humans and AI.
// Reuses the campaign Player (movement, weapons, art) and Projectile classes.
// Each fighter gets its own "world": the game object, seen with the other team as enemies.
(function () {
  'use strict';

  const SETUP_KEY = 'frater_fortis_versus';
  const COLS = 48;
  const ROWS = 20;
  const GROUND = 17;
  const MAP_W = COLS * TILE_SIZE;
  const MAP_H = ROWS * TILE_SIZE;
  const MID = MAP_W / 2;

  const MAX_HP = 160;
  const DAMAGE_SCALE = 0.65;   // campaign weapons are tuned against 28 HP grunts
  const HIT_CAP = 70;          // no single hit kills a full health fighter
  const SPAWN_SHIELD = 1.2;
  const STAR_TIME = 3;
  const FLAG_RETURN = 6;
  const FLAG_REGRAB = 1;
  const SUDDEN_DEATH = 60;
  const ZONE_HALF = 66;
  const ZONE_MOVE = 20;

  const TEAMS = [
    { name: 'ROUGES', color: '#F87171', dark: '#B91C1C' },
    { name: 'BLEUS', color: '#38BDF8', dark: '#1D4ED8' }
  ];
  const MODES = {
    zone: { name: 'Défense de zone', target: 50, time: 180, respawn: 2, rule: 'Un point par seconde quand seule votre équipe occupe la zone. Elle se déplace. Premier à 50.' },
    flag: { name: 'Capture du drapeau', target: 3, time: 240, respawn: 3.5, rule: 'Rapportez le drapeau adverse à votre base, le vôtre étant en place. Un porteur touché le lâche. Premier à 3.' }
  };
  // reaction: seconds before shooting; burst: share of the time the trigger is held;
  // speed: running speed; damage: dealt by AI shots; special: chance per second;
  // dodge: chance to jump over an incoming shot.
  const AI_LEVELS = {
    facile:    { reaction: 0.75, burst: 0.4, speed: 0.8, damage: 0.45, special: 0.04, hold: 1.2, dodge: 0.05 },
    normal:    { reaction: 0.45, burst: 0.55, speed: 0.88, damage: 0.65, special: 0.1, hold: 1.4, dodge: 0.3 },
    difficile: { reaction: 0.16, burst: 0.9, speed: 1, damage: 1, special: 0.35, hold: 1.6, dodge: 0.7 }
  };
  const WEAPON_RANGE = { shotgun: 150, fireball: 210, spectral: 270, minigun: 330, rifle: 360, arc: 340, rocket: 380, rail: 420 };

  // Arenas are written for the left half only and mirrored. [row, firstCol, lastCol, tile]
  const MAPS = [
    {
      id: 'forum', name: 'Forum', biome: 'frontier', flagCol: 4, flagRow: GROUND,
      blocks: [[14, 8, 14, 5], [14, 20, 23, 5], [11, 14, 19, 5], [8, 21, 23, 5]],
      zones: [GROUND, 14, 8]
    },
    {
      id: 'pons', name: 'Pons', biome: 'jungle', flagCol: 4, flagRow: 14,
      blocks: [[14, 2, 7, 3], [15, 2, 7, 3], [16, 2, 7, 3], [14, 12, 17, 5], [11, 9, 14, 5], [15, 21, 23, 2], [16, 21, 23, 2], [12, 21, 23, 5], [9, 21, 23, 5]],
      zones: [12, 15, 9]
    },
    {
      id: 'fornax', name: 'Fornax', biome: 'volcano', flagCol: 4, flagRow: GROUND,
      blocks: [[13, 18, 23, 4], [14, 12, 15, 5], [11, 6, 11, 5], [10, 21, 23, 5], [8, 13, 16, 5]],
      zones: [GROUND, 13, 10]
    }
  ];

  function buildMap(def) {
    const map = new TileMap(COLS, ROWS, def.biome);
    for (let c = 0; c < COLS; c++) {
      for (let r = GROUND; r < ROWS; r++) map.set(c, r, r === ROWS - 1 ? 6 : 1);
      if (c < 2 || c >= COLS - 2) {
        for (let r = 0; r < ROWS; r++) map.set(c, r, 6);
      }
    }
    for (const [row, from, to, tile] of def.blocks) {
      for (let c = from; c <= to; c++) {
        map.set(c, row, tile);
        map.set(COLS - 1 - c, row, tile);
      }
    }
    // Arenas do not break: both sides stay equal and the AI paths stay valid.
    map.damageTile = () => {};
    return map;
  }

  /* ----- Navigation: ground segments linked by jumps tested with the real physics ----- */
  class Navigation {
    constructor(map, speed, jump) {
      this.map = map;
      this.speed = speed;
      this.jump = jump;
      this.segments = [];
      for (let r = 3; r < map.rows; r++) {
        let start = -1;
        for (let c = 0; c <= map.cols; c++) {
          const stand = c < map.cols && (map.isSolid(c, r) || map.isPlatform(c, r)) &&
            !map.isSolid(c, r - 1) && !map.isSolid(c, r - 2);
          if (stand && start < 0) start = c;
          if (!stand && start >= 0) {
            this.segments.push({ id: this.segments.length, row: r, y: r * TILE_SIZE, x0: start * TILE_SIZE + 5, x1: c * TILE_SIZE - 5, edges: [] });
            start = -1;
          }
        }
      }
      for (const segment of this.segments) this.link(segment);
    }

    at(x, y) {
      const row = Math.round(y / TILE_SIZE);
      return this.segments.find(s => s.row === row && x >= s.x0 - 10 && x <= s.x1 + 10) || null;
    }

    // First ground under a point (an airborne target).
    below(x, y) {
      let best = null;
      for (const s of this.segments) {
        if (x >= s.x0 - 10 && x <= s.x1 + 10 && s.y >= y - 4 && (!best || s.y < best.y)) best = s;
      }
      return best;
    }

    simulate(x, y, move) {
      const dt = 1 / 60;
      const ghost = { x, y, vx: 0, vy: 0, w: 16, h: 30, onGround: false };
      if (move.type === 'jump') ghost.vy = this.jump;
      else if (move.type === 'drop') ghost.y += 6;
      else ghost.onGround = true;
      let left = move.type !== 'walk';
      let air = 0;
      for (let t = 0; t < 2.5; t += dt) {
        let dir = t >= move.delay ? move.dir : 0;
        if (move.release && left) dir = 0;
        if (dir) ghost.vx = dir * this.speed;
        else {
          ghost.vx *= Math.pow(0.001, dt);
          if (Math.abs(ghost.vx) < 8) ghost.vx = 0;
        }
        ghost.vy = Math.min(680, ghost.vy + 1180 * dt);
        Player.prototype.moveAndCollide.call(ghost, dt, this.map);
        if (!ghost.onGround) { left = true; air += dt; continue; }
        if (left && air > 0.08) return { x: ghost.x, y: ghost.y, time: t };
      }
      return null;
    }

    link(from) {
      const add = (move, x) => {
        const landing = this.simulate(x, from.y, move);
        if (!landing) return;
        const to = this.at(landing.x, landing.y);
        if (!to || to === from) return;
        // A takeoff a few pixels off must still land there.
        if (move.type !== 'walk') {
          for (const nudge of [-4, 4]) {
            const near = this.simulate(x + nudge, from.y, move);
            if (!near || this.at(near.x, near.y) !== to) return;
          }
        }
        from.edges.push({ ...move, x, to, landX: landing.x, time: landing.time });
      };
      const takeoffs = [];
      for (let x = from.x0 + 6; x <= from.x1 - 6; x += 12) takeoffs.push(x);
      for (const x of takeoffs) {
        add({ type: 'jump', dir: 0, delay: 0 }, x);
        for (const dir of [-1, 1]) {
          for (const delay of [0, 0.22, 0.38]) add({ type: 'jump', dir, delay }, x);
        }
        const col = Math.floor(x / TILE_SIZE);
        if (this.map.isPlatform(col, from.row)) {
          for (const dir of [-1, 0, 1]) add({ type: 'drop', dir, delay: 0 }, x);
        }
      }
      for (const dir of [-1, 1]) {
        const x = dir < 0 ? from.x0 + 4 : from.x1 - 4;
        add({ type: 'walk', dir, delay: 0 }, x);
        add({ type: 'walk', dir, delay: 0, release: true }, x);
      }
    }

    // First move of the quickest route from (segment, x) to the goal segment.
    next(from, x, goal) {
      const cost = new Map([[from.id, 0]]);
      const arrival = new Map([[from.id, x]]);
      const first = new Map();
      const open = [from];
      const done = new Set();
      while (open.length) {
        open.sort((a, b) => cost.get(a.id) - cost.get(b.id));
        const node = open.shift();
        if (node === goal) return first.get(node.id) || null;
        if (done.has(node.id)) continue;
        done.add(node.id);
        for (const edge of node.edges) {
          if (done.has(edge.to.id)) continue;
          // Jumps cost a little more than walking, so routes do not hop for nothing.
          const total = cost.get(node.id) + Math.abs(edge.x - arrival.get(node.id)) / this.speed + edge.time + 0.12;
          if (!cost.has(edge.to.id) || total < cost.get(edge.to.id)) {
            cost.set(edge.to.id, total);
            arrival.set(edge.to.id, edge.landX);
            first.set(edge.to.id, node === from ? edge : first.get(node.id));
            open.push(edge.to);
          }
        }
      }
      return null;
    }
  }

  /* ----- Fighter: a campaign Player with health, a team and no extra lives ----- */
  const emptyInput = () => ({ left: false, right: false, up: false, down: false, jump: false, fire: false, melee: false, special: false });

  class Fighter extends Player {
    constructor(match, team, slot, control, heroId) {
      super(control === 'p2' ? 1 : 0, heroId, 0, 0);
      this.match = match;
      this.team = team;
      this.slot = slot;
      this.control = control;
      this.maxHp = MAX_HP;
      this.hp = MAX_HP;
      this.cmd = emptyInput();
      this.kills = 0;
      this.deaths = 0;
      this.captures = 0;
      this.respawnTimer = 0;
      this.contactGuard = 0;
      this.flag = null;
      this.brain = null;
    }

    get hitHeight() { return this.isCrouching ? 18 : 28; }

    get label() { return this.control === 'ai' ? 'IA' : this.control === 'p1' ? 'J1' : 'J2'; }

    update(dt, world) {
      this.contactGuard = Math.max(0, this.contactGuard - dt);
      super.update(dt, world);
    }

    melee(world) {
      super.melee(world);
      const reachX = this.x + this.facing * 20;
      const reachY = this.isCrouching ? this.y - 8 : this.y - 16;
      for (const shot of this.match.shots) {
        if (shot.team !== this.team && Math.abs(shot.x - reachX) < 24 && Math.abs(shot.y - reachY) < 24) {
          shot.team = this.team;
          shot.world = world;
          // A shot that travels mostly up or down is sent back along its own line.
          if (Math.abs(shot.vy) > Math.abs(shot.vx)) shot.vy = -shot.vy * 1.4;
          shot.vx = -shot.vx * 1.4;
          shot.hitSet.clear();
          this.match.say(shot.x, shot.y - 10, 'DEFLEXIO!', '#38BDF8');
        }
      }
    }

    special(world) {
      super.special(world);
      if (this.starPowerTimer > STAR_TIME) {
        this.starPowerTimer = STAR_TIME;
        this.invuln = STAR_TIME;
      }
    }

    // Same signature as Enemy.takeDamage: projectiles and blasts call it.
    takeDamage(amount, knock, world) {
      if (this.dead || this.invuln > 0 || this.match.over) return;
      const attacker = world && world.owner;
      // Star contact reports 999 on every frame.
      if (amount >= 999) {
        if (this.contactGuard > 0) return;
        this.contactGuard = 0.8;
      }
      let damage = Math.min(HIT_CAP, amount * DAMAGE_SCALE);
      if (attacker && attacker.control === 'ai') damage *= this.match.ai.damage;
      this.hp -= damage;
      this.match.game.spawnDebris(this.x, this.y - 14, '#DC2626', 4);
      if (this.flag) this.match.dropFlag(this);
      if (this.hp <= 0) this.die(attacker);
    }

    // The campaign calls this on a fall.
    hurt() { this.die(null); }

    die(attacker) {
      if (this.dead) return;
      if (this.flag) this.match.dropFlag(this);
      this.dead = true;
      this.hp = 0;
      this.deaths++;
      this.respawnTimer = this.match.rule.respawn;
      if (attacker) attacker.kills++;
      const game = this.match.game;
      if (this.control !== 'ai') window.FraterVibration.player(this.match.fighters.filter(f => f.control !== 'ai').length < 2 ? null : (this.control === 'p1' ? 0 : 1));
      game.sound.sfxHurt();
      game.addShake(5);
      game.spawnDebris(this.x, this.y - 14, TEAMS[this.team].color, 14);
      this.match.say(this.x, this.y - 24, 'MORTUUS!', TEAMS[this.team].color);
    }

    respawn() {
      const base = this.match.bases[this.team];
      const side = this.team === 0 ? 1 : -1;
      this.x = base.x + side * this.slot * 22;
      this.y = base.y;
      this.vx = 0;
      this.vy = 0;
      this.h = 30;
      this.facing = side;
      this.isCrouching = false;
      this.onGround = true;
      this.resetJumpAssist();
      this.dead = false;
      this.hp = this.maxHp;
      this.invuln = SPAWN_SHIELD;
      this.starPowerTimer = 0;
      this.specialAmmo = 2;
      if (this.brain) this.brain.reset();
    }

    render(ctx) {
      if (this.dead) return;
      const team = TEAMS[this.team];
      const x = Math.round(this.x);
      const y = Math.round(this.y);
      ctx.fillStyle = team.color;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.ellipse(x, y, 15, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      PixelRenderer.drawHero(ctx, this.x, this.y, this.facing, this.heroId, this.walkPhase, this.muzzleFlash, this.meleeTimer, window.Salle.isOpen() ? 0 : this.invuln, this.isCrouching, this.starPowerTimer > 0, this.aimAngle);
      this.renderSight(ctx);

      const top = y - (this.isCrouching ? 28 : 42);
      ctx.fillStyle = '#050B1A';
      ctx.fillRect(x - 15, top, 30, 5);
      ctx.fillStyle = team.color;
      ctx.fillRect(x - 14, top + 1, Math.max(0, Math.round(28 * this.hp / this.maxHp)), 3);
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText(this.label, x + 1, top - 2);
      ctx.fillStyle = this.control === 'ai' ? team.color : '#FFF';
      ctx.fillText(this.label, x, top - 3);
    }
  }

  /* ----- AI ----- */
  class Brain {
    constructor(fighter, match, role) {
      this.me = fighter;
      this.match = match;
      this.role = role;       // 'attack' | 'defend'
      this.stuckMax = 0;
      this.reset();
    }

    reset() {
      this.move = null;       // current jump or drop
      this.airTime = 0;
      this.seen = 0;
      this.engaged = 0;
      this.push = 0;
      this.anchor = null;
      this.stuck = 0;
      this.detour = 0;
      this.detourDir = 1;
      this.clock = Math.random() * 3;
      this.via = null;        // high platform on the way, so the AI does not always run the same route
      this.carrying = null;
      this.dodged = new WeakSet();
    }

    nearestFoe() {
      let best = null;
      let distance = Infinity;
      for (const foe of this.match.fighters) {
        if (foe.team === this.me.team || foe.dead) continue;
        const d = Math.hypot(foe.x - this.me.x, foe.y - this.me.y);
        if (d < distance) { distance = d; best = foe; }
      }
      return best;
    }

    clearShot(foe) {
      const map = this.match.game.map;
      const row = Math.floor((this.me.y - 17) / TILE_SIZE);
      const from = Math.floor(Math.min(this.me.x, foe.x) / TILE_SIZE);
      const to = Math.floor(Math.max(this.me.x, foe.x) / TILE_SIZE);
      for (let c = from; c <= to; c++) if (map.isSolid(c, row)) return false;
      return true;
    }

    // Open air between the AI and a foe on another level (tiles sampled every 8 px along the line).
    clearLine(foe) {
      const map = this.match.game.map;
      const x0 = this.me.x;
      const y0 = this.me.y - 17;
      const x1 = foe.x;
      const y1 = foe.y - 14;
      const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8);
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        if (map.isSolid(Math.floor((x0 + (x1 - x0) * t) / TILE_SIZE), Math.floor((y0 + (y1 - y0) * t) / TILE_SIZE))) return false;
      }
      return true;
    }

    // A flag run goes over the top from time to time.
    detourPoint(x, y) {
      const flagRun = !!this.me.flag;
      if (this.carrying !== flagRun) {
        this.carrying = flagRun;
        this.via = null;
        if (Math.random() < 0.65) {
          const high = this.me.nav.segments.filter(s => s.row < GROUND && s.x0 < MID + 220 && s.x1 > MID - 220);
          const pick = high[Math.floor(Math.random() * high.length)];
          if (pick) this.via = { x: Math.max(pick.x0 + 8, Math.min(pick.x1 - 8, MID)), y: pick.y, left: 5 };
        }
      }
      const via = this.via;
      if (via && (Math.sign(x - via.x) === Math.sign(this.me.x - via.x) ||
        (Math.abs(this.me.x - via.x) < 50 && Math.abs(this.me.y - via.y) < 30))) {
        this.via = null;
      }
      return this.via || { x, y };
    }

    // Where this bot wants to be.
    goal() {
      const me = this.me;
      const match = this.match;
      const mates = match.fighters.filter(f => f.team === me.team && f !== me);
      if (match.mode === 'zone') {
        const zone = match.zone;
        const offset = (me.slot === 0 ? -1 : 1) * 24 * (me.team === 0 ? 1 : -1);
        if (this.role === 'defend' && mates.length) {
          const intruder = match.fighters.find(f => f.team !== me.team && !f.dead &&
            Math.abs(f.x - zone.x) < 200 && Math.abs(f.y - zone.y) < 90);
          if (intruder && match.inZone(mates[0])) return { x: intruder.x, y: intruder.y };
        }
        return { x: zone.x + (mates.length ? offset : 0), y: zone.y };
      }

      const own = match.flags[me.team];
      const theirs = match.flags[1 - me.team];
      const dist = p => Math.abs(p.x - me.x) + Math.abs(p.y - me.y);
      const lost = !own.home;
      if (me.flag) {
        // Cannot score while our own flag is away: hunt it unless a team mate does.
        const hunter = mates.some(f => !f.dead);
        if (lost && !hunter) return { x: own.x, y: own.y };
        return this.detourPoint(match.bases[me.team].x, match.bases[me.team].y);
      }
      if (lost && !own.carrier) return { x: own.x, y: own.y };

      let role = this.role;
      const mate = mates[0];
      // Next to a human, take the job the human is not doing.
      if (mate && mate.control !== 'ai') {
        const home = Math.abs(mate.x - match.bases[me.team].x) < MAP_W * 0.35;
        role = home && !mate.flag ? 'attack' : 'defend';
      }
      if (mate && role === 'defend') {
        if (own.carrier) return { x: own.carrier.x, y: own.carrier.y };
        const base = match.bases[me.team];
        const raider = match.fighters.find(f => f.team !== me.team && !f.dead && Math.abs(f.x - base.x) < MAP_W * 0.36);
        if (raider) return { x: raider.x, y: raider.y };
        const side = me.team === 0 ? 1 : -1;
        return { x: base.x + side * (60 + Math.sin(this.clock * 0.7) * 50), y: base.y };
      }
      if (theirs.carrier) {
        // A team mate is bringing it home: clear the way.
        const foe = own.carrier || this.nearestFoe();
        return foe ? { x: foe.x, y: foe.y } : match.bases[me.team];
      }
      if (own.carrier && (!mate || mate.dead) && dist(own.carrier) < dist(theirs)) return { x: own.carrier.x, y: own.carrier.y };
      return this.detourPoint(theirs.x, theirs.y);
    }

    dodge(cmd) {
      const me = this.me;
      if (!me.onGround || this.move) return;
      for (const shot of this.match.shots) {
        const gap = me.x - shot.x;
        if (shot.team === me.team || this.dodged.has(shot) || gap * shot.vx <= 0 || Math.abs(gap) > 190 || Math.abs(shot.y - (me.y - 15)) > 18) continue;
        this.dodged.add(shot);
        if (Math.random() < this.match.ai.dodge) cmd.jump = true;
      }
    }

    think(dt) {
      const me = this.me;
      const match = this.match;
      const cmd = emptyInput();
      const nav = me.nav;
      const goal = this.goal();
      this.clock += dt;
      if (this.via && (this.via.left -= dt) <= 0) this.via = null;

      const goalSegment = nav.below(goal.x, goal.y - 6);
      const goalX = goalSegment ? Math.max(goalSegment.x0, Math.min(goalSegment.x1, goal.x)) : goal.x;
      const walk = (x, slack = 7) => {
        if (x < me.x - slack) cmd.left = true;
        else if (x > me.x + slack) cmd.right = true;
      };

      if (me.onGround) {
        if (this.move && this.airTime > 0.08) this.move = null;
        this.airTime = 0;
        const segment = nav.at(me.x, me.y);
        if (this.move) {
          // The jump has not left the ground (ceiling): try again.
          this.airTime += dt;
        } else if (!segment || !goalSegment || segment === goalSegment) {
          walk(goalX);
        } else {
          const edge = nav.next(segment, me.x, goalSegment);
          if (!edge) walk(goalX);
          else if (edge.type === 'walk') {
            walk(edge.x + edge.dir * 40, 1);
            if (Math.abs(me.x - edge.x) < 20) this.move = edge;
          } else if (Math.abs(me.x - edge.x) <= me.hero.speed * dt + 1.5) {
            me.x = edge.x;
            me.vx = 0;
            this.move = edge;
            cmd.jump = true;
            if (edge.type === 'drop') cmd.down = true;
            else if (edge.dir && !edge.delay) walk(me.x + edge.dir * 99, 1);
          } else walk(edge.x, 1);
        }
      } else if (this.move) {
        this.airTime += dt;
        const edge = this.move;
        if (this.airTime >= edge.delay && !(edge.release && this.airTime > 0.12) && edge.dir) walk(me.x + edge.dir * 99, 1);
      } else {
        walk(goalX);
      }

      const walking = this.move && this.move.type === 'walk';
      if (walking && me.onGround) {
        // Keep going over the ledge; forget it if something blocks the way.
        cmd.left = this.move.dir < 0;
        cmd.right = this.move.dir > 0;
        this.airTime += dt;
        if (this.airTime > 0.8) this.move = null;
      }

      this.fight(dt, cmd, goal);
      this.dodge(cmd);
      this.watch(dt, cmd, goal);
      return cmd;
    }

    fight(dt, cmd, goal) {
      const me = this.me;
      const ai = this.match.ai;
      const foe = this.nearestFoe();
      this.push = Math.max(0, this.push - dt);
      if (!foe) { this.seen = 0; return; }
      const dx = foe.x - me.x;
      const dy = foe.y - me.y;
      const range = WEAPON_RANGE[me.hero.weaponType] || 300;
      const aligned = Math.abs(dy) < 24 && Math.abs(dx) < range && !foe.invuln && this.clearShot(foe);
      // Version 1.5.0: a foe straight above or below, or on the 45 degree line, can be shot at too
      // (never while the AI is in the middle of a jump or drop). Same reaction time and bursts as level shots.
      let tilt = 0;
      if (!aligned && !this.move && !foe.invuln && !me.flag && Math.abs(dy) >= 24 && this.clearLine(foe)) {
        const ax = Math.abs(dx);
        const ay = Math.abs(dy);
        const down = dy > 0;
        if (ax < 12 && ay < range && (!down || !me.onGround || me.platformUnder(this.match.game.map))) tilt = down ? 1 : -1;
        else if (Math.abs(ax - ay) < 12 && ax < Math.min(range, 220)) tilt = down ? 1 : -1;
      }
      this.seen = (aligned || tilt) ? this.seen + dt : Math.max(0, this.seen - dt * 2);

      if (Math.abs(dx) < 34 && Math.abs(dy) < 24 && this.seen > ai.reaction && me.meleeTimer <= 0 && Math.random() < dt * 3) {
        cmd.melee = true;
      }
      if (me.specialAmmo > 0 && !me.flag && Math.abs(dx) < 240 && Math.abs(dy) < 70 && Math.random() < dt * ai.special) {
        cmd.special = true;
      }
      // A foe just above: jump to line up the shot.
      if (!aligned && me.onGround && !this.move && !me.flag && dy < -24 && dy > -90 && Math.abs(dx) < 200 && Math.random() < dt * 1.5) {
        cmd.jump = true;
      }
      if (!(aligned || tilt) || this.seen < ai.reaction) return;

      const trigger = (this.clock % 1) < ai.burst;
      if (tilt) {
        // Straight: stand still and aim. On the diagonal: walk towards the foe while aiming (the aim follows the walk).
        const straight = Math.abs(dx) < 12;
        cmd.aimUp = tilt < 0;
        cmd.aimDown = tilt > 0;
        cmd.left = !straight && dx < 0;
        cmd.right = !straight && dx > 0;
        cmd.jump = false;
        if (trigger) cmd.fire = true;
        return;
      }
      // A defender standing by the flag we want is dealt with first.
      const guarding = this.match.mode === 'flag' && !me.flag &&
        Math.abs(foe.x - this.match.bases[1 - me.team].x) < 220;
      if (guarding) this.push = 0;
      // Stand and shoot for a moment, then move on towards the objective.
      const stand = me.onGround && !this.move && !me.flag && this.push <= 0 && Math.abs(dx) < Math.min(range, 230);
      if (stand) {
        this.engaged += dt;
        cmd.left = false;
        cmd.right = false;
        cmd.jump = false;
        me.facing = dx >= 0 ? 1 : -1;
        if (this.engaged > ai.hold && !guarding) { this.engaged = 0; this.push = 1.2; }
      }
      const heading = cmd.right ? 1 : cmd.left ? -1 : me.facing;
      if (trigger && heading === (dx >= 0 ? 1 : -1)) cmd.fire = true;
    }

    // Unstick: wanting to be elsewhere without getting anywhere.
    watch(dt, cmd, goal) {
      const me = this.me;
      const far = Math.abs(goal.x - me.x) > 60 || Math.abs(goal.y - me.y) > 50;
      if (!this.anchor || !far || Math.hypot(me.x - this.anchor.x, me.y - this.anchor.y) > 40) {
        this.anchor = { x: me.x, y: me.y };
        this.stuck = 0;
      } else {
        this.stuck += dt;
        this.stuckMax = Math.max(this.stuckMax, this.stuck);
      }
      this.detour = Math.max(0, this.detour - dt);
      if (this.stuck > 2.5 && this.detour <= 0 && !cmd.fire) {
        this.detour = 0.6;
        this.detourDir = Math.random() < 0.5 ? -1 : 1;
        this.move = null;
        this.push = 2;
        cmd.jump = true;
      }
      if (this.detour > 0) {
        cmd.left = this.detourDir < 0;
        cmd.right = this.detourDir > 0;
      }
    }
  }

  /* ----- Match ----- */
  class Versus {
    constructor(game) {
      this.game = game;
      this.setup = this.loadSetup();
      this.fighters = [];
      this.shots = [];
      this.over = null;
      this.active = false;
      this.bindUI();
    }

    /* Setup screen */
    loadSetup() {
      const setup = { mode: 'zone', size: 1, map: 'forum', seats: [['p1', 'ai'], ['ai', 'ai']], heroes: { p1: 'guillaumus', p2: 'florianus' } };
      try {
        const saved = JSON.parse(localStorage.getItem(SETUP_KEY) || '{}') || {};
        if (MODES[saved.mode]) setup.mode = saved.mode;
        if (saved.size === 1 || saved.size === 2) setup.size = saved.size;
        if (MAPS.some(m => m.id === saved.map)) setup.map = saved.map;
        if (Array.isArray(saved.seats) && saved.seats.length === 2) {
          setup.seats = saved.seats.map(team => [0, 1].map(i => ['p1', 'p2', 'ai'].includes(team && team[i]) ? team[i] : 'ai'));
        }
        for (const who of ['p1', 'p2']) {
          if (saved.heroes && HERO_DATA[saved.heroes[who]]) setup.heroes[who] = saved.heroes[who];
        }
      } catch (e) { /* defaults */ }
      return setup;
    }

    saveSetup() {
      try { localStorage.setItem(SETUP_KEY, JSON.stringify(this.setup)); } catch (e) { /* private mode */ }
    }

    bindUI() {
      const byId = id => document.getElementById(id);
      byId('btn-versus').onclick = () => {
        this.game.sound.init();
        this.openSetup();
      };
      byId('btn-versus-back').onclick = () => this.game.showScreen('screen-title');
      byId('btn-versus-start').onclick = () => this.start();
      byId('btn-versus-level').onclick = () => window.Salle.open();
      byId('btn-versus-again').onclick = () => this.start();
      byId('btn-versus-setup').onclick = () => {
        this.game.leaveMission();
        this.openSetup();
      };
      byId('btn-versus-title').onclick = () => this.game.goTitle();
    }

    humans() {
      const seated = this.setup.seats.flatMap(team => team.slice(0, this.setup.size));
      return ['p1', 'p2'].filter(who => seated.includes(who));
    }

    openSetup() {
      this.renderSetup();
      this.game.showScreen('screen-versus');
    }

    renderSetup() {
      const setup = this.setup;
      const pills = (id, choices, current, pick) => {
        const wrap = document.getElementById(id);
        // Buttons are updated in place, so gamepad and keyboard focus stay put.
        if (wrap.children.length !== choices.length) {
          wrap.textContent = '';
          choices.forEach(() => wrap.appendChild(document.createElement('button')));
        }
        choices.forEach(([value, label], i) => {
          const button = wrap.children[i];
          button.type = 'button';
          button.className = 'hero-pill' + (value === current ? ' active' : '') + (button.classList.contains('pad-focus') ? ' pad-focus' : '');
          button.dataset.value = value;
          button.textContent = label;
          button.onclick = () => { pick(value); this.saveSetup(); this.renderSetup(); };
        });
      };
      pills('versus-mode', Object.entries(MODES).map(([id, mode]) => [id, mode.name]), setup.mode, v => { setup.mode = v; });
      pills('versus-size', [[1, '1 contre 1'], [2, '2 contre 2']], setup.size, v => { setup.size = v; });
      pills('versus-map', MAPS.map(m => [m.id, m.name]), setup.map, v => { setup.map = v; });
      document.getElementById('versus-rule').textContent = MODES[setup.mode].rule;
      this.drawPreview();

      setup.seats.forEach((team, t) => {
        const wrap = document.getElementById('versus-team-' + t);
        if (!wrap.children.length) {
          for (let i = 0; i < 2; i++) {
            const row = document.createElement('div');
            row.className = 'versus-seat';
            const who = document.createElement('select');
            who.setAttribute('aria-label', `Équipe ${TEAMS[t].name}, place ${i + 1}`);
            [['p1', 'Joueur 1'], ['p2', 'Joueur 2'], ['ai', 'IA']].forEach(([value, label]) => who.add(new Option(label, value)));
            const hero = document.createElement('select');
            hero.setAttribute('aria-label', `Héros, équipe ${TEAMS[t].name}, place ${i + 1}`);
            Object.values(HERO_DATA).forEach(h => hero.add(new Option(h.name, h.id)));
            hero.add(new Option('Héros au hasard', ''));
            who.onchange = () => {
              // A human sits in one place only.
              if (who.value !== 'ai') {
                this.setup.seats.forEach((seats, a) => seats.forEach((value, b) => {
                  if (value === who.value && (a !== t || b !== i)) seats[b] = 'ai';
                }));
              }
              this.setup.seats[t][i] = who.value;
              this.saveSetup();
              this.renderSetup();
            };
            hero.onchange = () => {
              const value = this.setup.seats[t][i];
              if (value !== 'ai' && hero.value) this.setup.heroes[value] = hero.value;
              this.saveSetup();
              this.renderSetup();
            };
            row.append(who, hero);
            wrap.appendChild(row);
          }
        }
        [...wrap.children].forEach((row, i) => {
          const [who, hero] = row.children;
          row.style.display = i < setup.size ? '' : 'none';
          who.value = team[i];
          hero.disabled = team[i] === 'ai';
          hero.value = team[i] === 'ai' ? '' : setup.heroes[team[i]];
        });
      });

      const humans = this.humans();
      document.getElementById('btn-versus-start').disabled = !humans.length;
      const names = { facile: 'Facile', normal: 'Normal', difficile: 'Difficile' };
      document.getElementById('versus-note').textContent = !humans.length
        ? 'Placez au moins un joueur.'
        : `IA : niveau ${names[this.game.difficulty]}. ` +
          (humans.length === 2 ? 'Joueur 2 : flèches, K L M, ou deuxième manette.' : 'Un joueur peut jouer au tactile (J1).') +
          ' Modes locaux, sur le même écran.';
    }

    drawPreview() {
      const canvas = document.getElementById('versus-preview');
      const ctx = canvas.getContext('2d');
      const def = MAPS.find(m => m.id === this.setup.map);
      const style = BIOME_STYLES[def.biome];
      const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
      sky.addColorStop(0, style.skyTop);
      sky.addColorStop(1, style.skyBot);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.scale(canvas.width / MAP_W, canvas.height / MAP_H);
      buildMap(def).render(ctx, 0, 0, MAP_W, MAP_H);
      [0, 1].forEach(team => this.drawFlag(ctx, this.baseOf(def, team).x, this.baseOf(def, team).y, team, 2));
      ctx.restore();
    }

    baseOf(def, team) {
      const x = (def.flagCol + 0.5) * TILE_SIZE;
      return { x: team === 0 ? x : MAP_W - x, y: def.flagRow * TILE_SIZE };
    }

    /* Match flow */
    start() {
      if (!this.humans().length) return;
      const game = this.game;
      const setup = this.setup;
      this.saveSetup();
      this.mode = setup.mode;
      this.rule = MODES[setup.mode];
      this.def = MAPS.find(m => m.id === setup.map);
      this.difficulty = game.difficulty;
      this.ai = AI_LEVELS[this.difficulty] || AI_LEVELS.normal;
      this.bases = [this.baseOf(this.def, 0), this.baseOf(this.def, 1)];

      game.map = buildMap(this.def);
      game.enemies = [];
      game.players = [];
      game.cages = [];
      game.props = [];
      game.checkpoints = [];
      game.boss = null;
      game.heli = null;
      game.projectiles = [];
      game.particles = [];
      game.floatingTexts = [];
      game.timers = [];
      game.banner = null;
      game.hitStopTimer = 0;
      game.shakeAmount = 0;
      game.twoPlayer = this.humans().includes('p2');   // J2 needs the M key
      game.input.clear();

      this.shots = [];
      this.over = null;
      this.overTimer = 0;
      this.time = this.rule.time;
      this.sudden = false;
      this.score = [0, 0];
      this.elapsed = 0;
      this.record = [];

      const free = Object.keys(HERO_DATA).filter(id => !this.humans().some(who => setup.heroes[who] === id));
      const navigations = {};
      this.fighters = [];
      for (let team = 0; team < 2; team++) {
        for (let slot = 0; slot < setup.size; slot++) {
          const control = setup.seats[team][slot];
          const hero = control === 'ai' ? free.splice(Math.floor(Math.random() * free.length), 1)[0] : setup.heroes[control];
          const fighter = new Fighter(this, team, slot, control, hero);
          if (control === 'ai') {
            fighter.hero = { ...fighter.hero, speed: fighter.hero.speed * this.ai.speed };
            const key = fighter.hero.speed + '/' + fighter.hero.jumpForce;
            fighter.nav = navigations[key] || (navigations[key] = new Navigation(game.map, fighter.hero.speed, fighter.hero.jumpForce));
            // With a team mate, the first AI attacks and the second one defends.
            fighter.brain = new Brain(fighter, this, slot === 0 ? 'attack' : 'defend');
          }
          this.fighters.push(fighter);
        }
      }
      for (const fighter of this.fighters) {
        fighter.world = this.worldFor(fighter);
        fighter.respawn();
      }

      this.flags = [0, 1].map(team => ({ team, x: this.bases[team].x, y: this.bases[team].y, vy: 0, home: true, carrier: null, timer: 0, lock: null, lockTime: 0 }));
      this.zoneOrder = Math.floor(Math.random() * this.def.zones.length);
      this.placeZone();

      this.active = true;
      game.state = 'versus';
      game.showScreen(null);
      game.sound.setTrack(this.def.biome === 'volcano' ? 'fornax' : this.def.biome === 'jungle' ? 'silva' : 'gloria');
      if (game.sound.musicEnabled) game.sound.startMusic();
      this.layout();
      this.camera(1);
      game.showBanner(this.rule.name + ' : ' + this.rule.target + (this.mode === 'flag' ? ' captures' : ' points') + ' pour gagner', 3);
      game.showFirstGuide();
    }

    stop() {
      this.active = false;
      this.fighters = [];
      this.shots = [];
      this.over = null;
    }

    worldFor(fighter) {
      const game = this.game;
      const world = Object.create(game);
      world.owner = fighter;
      world.enemies = this.fighters.filter(f => f.team !== fighter.team);
      world.input = { getPlayerInput: () => fighter.cmd };
      const list = [];
      list.push = (shot) => {
        shot.world = world;
        shot.team = fighter.team;
        return this.shots.push(shot);
      };
      world.projectiles = list;
      world.addShake = amount => game.addShake(amount * 0.6);
      world.triggerHitStop = () => {};
      return world;
    }

    say(x, y, text, color) {
      this.game.floatingTexts.push(new FloatingText(x, y, text, color));
    }

    update(dt) {
      const game = this.game;
      if (!this.active) return;
      if (game.banner && (game.banner.left -= dt) <= 0) game.banner = null;
      game.shakeAmount = Math.max(0, game.shakeAmount - dt * 28);
      for (const particle of game.particles) particle.update(dt);
      for (const text of game.floatingTexts) text.update(dt);
      game.particles = game.particles.filter(p => p.life > 0);
      game.floatingTexts = game.floatingTexts.filter(f => f.life > 0);
      if (this.over) {
        // A short pause, so a held button does not skip the result screen.
        if (this.overTimer > 0 && (this.overTimer -= dt) <= 0) this.showResult();
        return;
      }

      this.elapsed += dt;
      game.runTimers(dt);
      const bothHumans = this.fighters.filter(f => f.control !== 'ai').length === 2;
      for (const fighter of this.fighters) {
        if (fighter.dead) {
          if ((fighter.respawnTimer -= dt) <= 0) fighter.respawn();
          continue;
        }
        if (fighter.brain) fighter.cmd = fighter.brain.think(dt);
        else {
          fighter.cmd = game.input.getPlayerInput(fighter.control === 'p1' ? 0 : 1, bothHumans);
          if (fighter.flag) fighter.cmd.special = false;
        }
        fighter.update(dt, fighter.world);
      }
      for (const shot of this.shots) if (!shot.dead) shot.update(dt, shot.world);
      this.shots = this.shots.filter(s => !s.dead);

      if (this.mode === 'zone') this.updateZone(dt);
      else this.updateFlags(dt);
      this.camera(dt);
      if (!this.over) this.updateClock(dt);
    }

    updateClock(dt) {
      this.time -= dt;
      if (this.time > 0) return;
      const [red, blue] = this.score.map(Math.floor);
      if (red !== blue) this.finish(red > blue ? 0 : 1);
      else if (!this.sudden) {
        this.sudden = true;
        this.time = SUDDEN_DEATH;
        this.game.showBanner('Égalité : mort subite, le prochain point gagne', 3);
      } else this.finish(null);
    }

    point(team, amount) {
      this.score[team] += amount;
      const [red, blue] = this.score.map(Math.floor);
      if (Math.floor(this.score[team]) >= this.rule.target || (this.sudden && red !== blue)) this.finish(team);
    }

    /* Zone */
    placeZone() {
      const row = this.def.zones[this.zoneOrder % this.def.zones.length];
      this.zone = { x: MID, y: row * TILE_SIZE, timer: ZONE_MOVE, holder: null, contested: false };
    }

    inZone(f) {
      const zone = this.zone;
      return !f.dead && Math.abs(f.x - zone.x) <= ZONE_HALF && f.y <= zone.y + 4 && f.y > zone.y - 70;
    }

    updateZone(dt) {
      const inside = [0, 1].map(team => this.fighters.some(f => f.team === team && this.inZone(f)));
      this.zone.contested = inside[0] && inside[1];
      this.zone.holder = inside[0] === inside[1] ? null : inside[0] ? 0 : 1;
      if (this.zone.holder !== null) this.point(this.zone.holder, dt);
      if (this.over) return;
      if ((this.zone.timer -= dt) <= 0) {
        this.zoneOrder++;
        this.placeZone();
        this.game.sound.sfxCheckpoint();
        this.game.showBanner('La zone se déplace !', 1.8);
      }
    }

    /* Flags */
    dropFlag(fighter) {
      const flag = fighter.flag;
      if (!flag) return;
      fighter.flag = null;
      flag.carrier = null;
      flag.x = fighter.x;
      flag.y = fighter.y;
      flag.vy = 0;
      flag.timer = FLAG_RETURN;
      flag.lock = fighter;
      flag.lockTime = FLAG_REGRAB;
      this.say(flag.x, flag.y - 44, 'DRAPEAU LÂCHÉ', TEAMS[flag.team].color);
    }

    returnFlag(flag) {
      const base = this.bases[flag.team];
      Object.assign(flag, { x: base.x, y: base.y, vy: 0, home: true, carrier: null, timer: 0, lock: null });
    }

    updateFlags(dt) {
      const map = this.game.map;
      for (const flag of this.flags) {
        flag.lockTime = Math.max(0, flag.lockTime - dt);
        if (flag.carrier) {
          flag.x = flag.carrier.x;
          flag.y = flag.carrier.y;
        } else if (!flag.home) {
          // A flag dropped in mid air falls to the ground below.
          flag.vy = Math.min(500, flag.vy + 900 * dt);
          const next = flag.y + flag.vy * dt;
          const col = Math.floor(flag.x / TILE_SIZE);
          const row = Math.floor(next / TILE_SIZE);
          if ((map.isSolid(col, row) || map.isPlatform(col, row)) && flag.y <= row * TILE_SIZE + 0.5) {
            flag.y = row * TILE_SIZE;
            flag.vy = 0;
          } else flag.y = next;
          if ((flag.timer -= dt) <= 0) {
            this.returnFlag(flag);
            this.say(flag.x, flag.y - 44, 'DRAPEAU RENTRÉ', TEAMS[flag.team].color);
          }
        }
        if (flag.carrier) continue;
        for (const f of this.fighters) {
          if (f.dead || Math.abs(f.x - flag.x) > 18 || Math.abs(f.y - flag.y) > 30) continue;
          if (f.team === flag.team) {
            if (flag.home) continue;
            this.returnFlag(flag);
            this.game.sound.sfxCheckpoint();
            this.say(f.x, f.y - 52, 'DRAPEAU REPRIS !', TEAMS[f.team].color);
          } else {
            if (flag.lockTime > 0 && flag.lock === f) continue;
            flag.carrier = f;
            flag.home = false;
            f.flag = flag;
            f.invuln = 0;
            f.starPowerTimer = 0;
            this.game.sound.sfxCheckpoint();
            this.say(f.x, f.y - 52, 'SIGNUM CAPTUM!', TEAMS[f.team].color);
          }
          break;
        }
      }
      for (const f of this.fighters) {
        const base = this.bases[f.team];
        if (!f.flag || !this.flags[f.team].home || Math.abs(f.x - base.x) > 24 || Math.abs(f.y - base.y) > 30) continue;
        this.returnFlag(f.flag);
        f.flag = null;
        f.captures++;
        this.game.sound.sfxRescue();
        this.game.addShake(8);
        this.game.showBanner('Point pour les ' + TEAMS[f.team].name + ' !', 2);
        this.point(f.team, 1);
      }
    }

    finish(winner) {
      if (this.over) return;
      const score = this.score.map(Math.floor);
      this.over = { winner, score };
      this.overTimer = 1.8;
      this.game.input.clear();
      if (winner !== null) this.game.sound.sfxVictory();

      // Records only count humans together on one side against AI alone.
      const sides = [...new Set(this.fighters.filter(f => f.control !== 'ai').map(f => f.team))];
      if (sides.length === 1 && this.fighters.every(f => f.team === sides[0] || f.control === 'ai')) {
        const side = sides[0];
        const result = winner === null ? 'draw' : winner === side ? 'win' : 'loss';
        this.record = window.FraterRecords.versus(this.mode, this.difficulty, result, score[side], score[1 - side]);
      }
      this.game.showBanner(winner === null ? 'Égalité !' : 'Victoire des ' + TEAMS[winner].name + ' !', 2);
    }

    showResult() {
      const { winner, score } = this.over;
      const title = document.getElementById('versus-result-title');
      title.textContent = winner === null ? '🤝 ÉGALITÉ' : '🏆 VICTOIRE DES ' + TEAMS[winner].name;
      title.style.color = winner === null ? '' : TEAMS[winner].color;
      document.getElementById('versus-result-subtitle').textContent =
        `${this.rule.name} • ${this.def.name} • ${score[0]} : ${score[1]}`;
      const lines = this.fighters.map(f =>
        `<div style="color:${TEAMS[f.team].color}">${f.label} ${f.hero.name} : <strong>${f.kills}</strong> éliminations` +
        (this.mode === 'flag' ? `, <strong>${f.captures}</strong> captures` : '') + '</div>');
      if (this.record.length) lines.push('<div class="new-record">Nouveau record ! (' + this.record.join(', ') + ')</div>');
      document.getElementById('versus-result-stats').innerHTML = lines.join('');
      this.game.state = 'versus_over';
      this.game.showScreen('screen-versus-result');
    }

    /* Display */
    layout() {
      const bar = document.getElementById('quick-bar').getBoundingClientRect();
      this.top = bar.left < window.innerWidth / 2 + 130 ? Math.round(bar.bottom + 6) : 10;
      this.size = window.innerWidth + 'x' + window.innerHeight;
    }

    camera(dt) {
      const game = this.game;
      const camera = game.camera;
      const w = game.canvas.width;
      const h = game.canvas.height;
      const fit = Math.min(w / MAP_W, h / MAP_H);
      const touch = game.input.shouldShowMobileHUD();
      // Spare height: the ground sits at the bottom, or above the touch buttons.
      const spare = viewH => (touch ? Math.max((MAP_H - viewH) / 2, MAP_H - viewH + 190 / camera.zoom) : MAP_H - viewH);
      if (fit >= 0.8) {
        // The whole arena fits: fixed view.
        camera.zoom = Math.min(1.7, fit);
        camera.x = (MAP_W - w / camera.zoom) / 2;
        const viewH = h / camera.zoom;
        camera.y = touch ? (MAP_H - viewH) / 2 : spare(viewH);
        return;
      }
      // Small screen: follow the humans (J1 first), arrows point at the objectives.
      const humans = this.fighters.filter(f => f.control !== 'ai');
      const watched = humans.length ? humans : this.fighters;
      const first = watched[0];
      const span = watched.length > 1 ? Math.abs(watched[0].x - watched[1].x) + 200 : 0;
      const zoom = Math.max(fit, Math.min(Math.max(0.9, Math.min(1.5, h / MAP_H)), span ? w / span : 9));
      camera.zoom += (zoom - camera.zoom) * Math.min(1, dt * 4);
      const viewW = w / camera.zoom;
      const viewH = h / camera.zoom;
      const centre = span ? (watched[0].x + watched[1].x) / 2 : first.x;
      // Landscape phones: scroll past the walls so a base is not under the buttons.
      const margin = touch && w > h ? 140 / camera.zoom : 0;
      const x = viewW >= MAP_W ? (MAP_W - viewW) / 2 : Math.max(-margin, Math.min(MAP_W - viewW + margin, centre - viewW / 2));
      const tall = viewH >= MAP_H - (touch && h > w ? 190 / camera.zoom : 0);
      const y = tall ? spare(viewH) : Math.max(0, Math.min(MAP_H - viewH, first.y - viewH * 0.55));
      camera.x += (x - camera.x) * Math.min(1, dt * 8);
      camera.y += (y - camera.y) * Math.min(1, dt * 8);
    }

    drawFlag(ctx, x, y, team, scale = 1) {
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.scale(scale, scale);
      ctx.fillStyle = '#E5E7EB';
      ctx.fillRect(-1, -40, 3, 40);
      ctx.fillStyle = '#F3AF21';
      ctx.fillRect(-3, -43, 7, 4);
      ctx.fillStyle = TEAMS[team].color;
      const side = team === 0 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(side, -39);
      ctx.lineTo(side * 20, -33);
      ctx.lineTo(side, -24);
      ctx.fill();
      ctx.strokeStyle = TEAMS[team].dark;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    drawObjectives(ctx) {
      for (const team of [0, 1]) {
        const base = this.bases[team];
        ctx.fillStyle = TEAMS[team].dark;
        ctx.fillRect(base.x - 24, base.y - 3, 48, 5);
        ctx.fillStyle = TEAMS[team].color;
        ctx.fillRect(base.x - 24, base.y - 3, 48, 2);
      }
      if (this.mode === 'zone') {
        const zone = this.zone;
        const color = zone.contested ? '#FACC15' : zone.holder === null ? '#F8FAFC' : TEAMS[zone.holder].color;
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.18 + Math.sin(this.elapsed * 4) * 0.05;
        ctx.fillRect(zone.x - ZONE_HALF, zone.y - 70, ZONE_HALF * 2, 70);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.setLineDash([9, 5]);
        ctx.lineDashOffset = -this.elapsed * 14;
        ctx.strokeRect(zone.x - ZONE_HALF, zone.y - 70, ZONE_HALF * 2, 70);
        ctx.setLineDash([]);
        const label = zone.contested ? 'ZONE DISPUTÉE' : zone.holder === null ? 'ZONE' : 'ZONE ' + TEAMS[zone.holder].name;
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000';
        ctx.fillText(`${label} (${Math.ceil(zone.timer)} s)`, zone.x + 1, zone.y - 75);
        ctx.fillStyle = color;
        ctx.fillText(`${label} (${Math.ceil(zone.timer)} s)`, zone.x, zone.y - 76);
      }
    }

    // Where the edge arrow towards an off-screen point goes, or null when the point is in view.
    arrowPoint(w, h, x, y) {
      const camera = this.game.camera;
      const sx = (x - camera.x) * camera.zoom;
      const sy = (y - camera.y) * camera.zoom;
      if (sx >= 0 && sx <= w && sy >= 0 && sy <= h) return null;
      return { sx, sy, ax: Math.max(34, Math.min(w - 34, sx)), ay: Math.max(this.top + 90, Math.min(h - 200, sy)) };
    }

    drawArrow(ctx, w, h, x, y, color, label) {
      const point = this.arrowPoint(w, h, x, y);
      if (!point) return;
      const { sx, sy, ax, ay } = point;
      const angle = Math.atan2(sy - ay, sx - ax);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-8, -13);
      ctx.lineTo(-8, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFF';
      ctx.fillText(label, ax, ay + 27);
    }

    drawHud(ctx, w, h) {
      const top = this.top;
      const panelW = Math.min(300, w - 24);
      const left = (w - panelW) / 2;
      ctx.fillStyle = 'rgba(9, 24, 59, 0.92)';
      ctx.fillRect(left, top, panelW, 46);
      ctx.strokeStyle = '#F3AF21';
      ctx.lineWidth = 2;
      ctx.strokeRect(left, top, panelW, 46);
      [0, 1].forEach(team => {
        ctx.textAlign = team === 0 ? 'left' : 'right';
        const x = team === 0 ? left + 10 : left + panelW - 10;
        ctx.fillStyle = TEAMS[team].color;
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(TEAMS[team].name, x, top + 15);
        ctx.font = 'bold 22px sans-serif';
        ctx.fillText(String(Math.floor(this.score[team])), x, top + 39);
        const goal = this.rule.target;
        const barW = panelW / 2 - 74;
        const barX = team === 0 ? left + 52 : left + panelW - 52 - barW;
        ctx.fillStyle = '#050B1A';
        ctx.fillRect(barX, top + 32, barW, 6);
        const filled = barW * Math.min(1, this.score[team] / goal);
        ctx.fillStyle = TEAMS[team].color;
        ctx.fillRect(team === 0 ? barX : barX + barW - filled, top + 32, filled, 6);
      });
      ctx.textAlign = 'center';
      ctx.fillStyle = this.sudden ? '#FACC15' : '#ECE6D8';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(window.FraterRecords.clock(Math.max(0, Math.ceil(this.time))), w / 2, top + 19);
      ctx.font = 'bold 9px sans-serif';
      ctx.fillStyle = '#FFD166';
      ctx.fillText(this.sudden ? 'MORT SUBITE' : (this.mode === 'flag' ? 'DRAPEAU : ' : 'ZONE : ') + this.rule.target, w / 2, top + 29);

      let y = top + 60;
      ctx.font = 'bold 11px sans-serif';
      for (const f of this.fighters.filter(f => f.control !== 'ai')) {
        const state = f.dead ? 'retour dans ' + Math.ceil(f.respawnTimer) + ' s' : f.flag ? 'PORTE LE DRAPEAU' : 'Spécial ' + ('⚡'.repeat(f.specialAmmo) || '0');
        const text = `${f.label} ${f.hero.name} (${TEAMS[f.team].name}) • ${state}`;
        ctx.fillStyle = '#000';
        ctx.fillText(text, w / 2 + 1, y + 1);
        ctx.fillStyle = TEAMS[f.team].color;
        ctx.fillText(text, w / 2, y);
        y += 15;
      }
      if (this.game.banner) this.game.drawCentered(ctx, this.game.banner.text, w, y + 12, '#FFD166');
    }

    render(ctx, w, h) {
      const game = this.game;
      if (this.size !== window.innerWidth + 'x' + window.innerHeight) {
        this.layout();
        this.camera(1);
      }
      const camera = game.camera;
      ctx.save();
      const shake = window.Salle.isOpen() || this.over ? 0 : game.shakeAmount;
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-Math.round(camera.x + (Math.random() - 0.5) * shake * 2), -Math.round(camera.y + (Math.random() - 0.5) * shake * 2));
      // Earth under the arena when the screen is taller than the map.
      ctx.fillStyle = '#05070F';
      ctx.fillRect(camera.x - 20, MAP_H, w / camera.zoom + 40, Math.max(0, camera.y + h / camera.zoom - MAP_H) + 20);
      game.map.render(ctx, camera.x, camera.y, w / camera.zoom, h / camera.zoom);
      this.drawObjectives(ctx);
      if (this.mode === 'flag') {
        for (const flag of this.flags) if (!flag.carrier) this.drawFlag(ctx, flag.x, flag.y, flag.team);
      }
      for (const fighter of this.fighters) fighter.render(ctx);
      if (this.mode === 'flag') {
        for (const flag of this.flags) if (flag.carrier) this.drawFlag(ctx, flag.x - flag.carrier.facing * 9, flag.y - 8, flag.team);
      }
      for (const shot of this.shots) shot.render(ctx);
      for (const particle of game.particles) particle.render(ctx);
      for (const text of game.floatingTexts) text.render(ctx);
      ctx.restore();

      if (this.over && game.state === 'versus_over') return;
      if (this.mode === 'zone') {
        this.drawArrow(ctx, w, h, this.zone.x, this.zone.y - 35, '#F8FAFC', 'ZONE');
      } else {
        for (const flag of this.flags) this.drawArrow(ctx, w, h, flag.x, flag.y - 20, TEAMS[flag.team].color, 'DRAPEAU');
      }
      this.drawHud(ctx, w, h);
    }
  }

  window.FraterVersus = { Versus, Navigation, buildMap, MAPS, MODES };
})();
