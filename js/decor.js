// The look of the places: tiles and platforms of each biome, scenery behind the levels, backgrounds.
// Everything is drawn by code. Loaded after provinces.js and bosses.js; it changes no collision.
(function () {
  'use strict';

  const T = TILE_SIZE;
  const rect = (ctx, color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
  const poly = (ctx, color, points) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.fill();
  };
  const disc = (ctx, color, x, y, r) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
  // Stable variation from a tile or a parallax index.
  const hash = (a, b = 0) => (((a * 73856093) ^ (b * 19349663)) >>> 0) % 1000 / 1000;
  const now = () => performance.now() / 1000;

  /* ------------------------------------------------------------------ platforms, one style per place */

  const PLATFORMS = {
    // Timber planks on struts.
    frontier(ctx, x, y, left, right) {
      rect(ctx, '#A0692F', x, y, T, 7); rect(ctx, '#C98F4B', x, y, T, 2); rect(ctx, '#5B3A1E', x, y + 7, T, 2);
      rect(ctx, '#3F2813', x + 11, y, 1, 7); rect(ctx, '#2A1B0D', x + 4, y + 3, 2, 2); rect(ctx, '#2A1B0D', x + 18, y + 3, 2, 2);
      if (left) poly(ctx, '#5B3A1E', [[x + 2, y + 9], [x + 6, y + 9], [x + 14, y + 18], [x + 10, y + 18]]);
      if (right) poly(ctx, '#5B3A1E', [[x + 18, y + 9], [x + 22, y + 9], [x + 14, y + 18], [x + 10, y + 18]]);
    },
    // A mossy bough with hanging leaves.
    jungle(ctx, x, y, left, right, c) {
      rect(ctx, '#4A3322', x, y + 2, T, 7); rect(ctx, '#2F1F14', x, y + 7, T, 2);
      rect(ctx, '#3F8F3A', x, y, T, 4); rect(ctx, '#63B356', x + 3, y, 7, 2); rect(ctx, '#63B356', x + 15, y, 5, 2);
      if (hash(c, 3) > 0.45) { rect(ctx, '#2F6F35', x + 8, y + 9, 2, 7); disc(ctx, '#3F8F3A', x + 9, y + 17, 3); }
      if (left) disc(ctx, '#2F6F35', x + 1, y + 5, 6);
      if (right) disc(ctx, '#2F6F35', x + T - 1, y + 5, 6);
    },
    // An iron grate, glowing from below.
    volcano(ctx, x, y) {
      rect(ctx, '#3A3F47', x, y, T, 3); rect(ctx, '#6B7280', x, y, T, 1); rect(ctx, '#23272E', x, y + 6, T, 3);
      for (let i = 2; i < T; i += 7) rect(ctx, '#4B5563', x + i, y + 3, 3, 3);
      rect(ctx, 'rgba(249,115,22,0.45)', x, y + 9, T, 2); rect(ctx, 'rgba(249,115,22,0.18)', x, y + 11, T, 3);
    },
    // A dressed stone ledge on corbels, edged with gold.
    citadel(ctx, x, y, left, right) {
      rect(ctx, '#94A3B8', x, y, T, 8); rect(ctx, '#CBD5E1', x, y, T, 2); rect(ctx, '#C9A227', x, y + 5, T, 1); rect(ctx, '#475569', x, y + 8, T, 2);
      rect(ctx, '#64748B', x + 12, y + 2, 1, 3);
      if (left) { rect(ctx, '#64748B', x + 2, y + 10, 8, 4); rect(ctx, '#475569', x + 2, y + 14, 4, 3); }
      if (right) { rect(ctx, '#64748B', x + 14, y + 10, 8, 4); rect(ctx, '#475569', x + 18, y + 14, 4, 3); }
    },
    // A galley deck and its ropes.
    sea(ctx, x, y, left, right) {
      rect(ctx, '#8B5A2B', x, y, T, 6); rect(ctx, '#B98149', x, y, T, 2); rect(ctx, '#4A2E14', x, y + 6, T, 3);
      rect(ctx, '#3A230F', x + 7, y, 1, 6); rect(ctx, '#3A230F', x + 17, y, 1, 6);
      ctx.strokeStyle = '#D9C49A'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + 9); ctx.quadraticCurveTo(x + 12, y + 15, x + T, y + 9); ctx.stroke();
      if (left) rect(ctx, '#D9C49A', x, y + 2, 3, 9);
      if (right) rect(ctx, '#D9C49A', x + T - 3, y + 2, 3, 9);
    },
    // A snowed-in ledge with icicles.
    alps(ctx, x, y, left, right, c) {
      rect(ctx, '#64748B', x, y + 3, T, 6); rect(ctx, '#F8FAFC', x, y, T, 5); rect(ctx, '#CBD5E1', x + 2, y + 4, 8, 2);
      poly(ctx, '#BAE6FD', [[x + 4, y + 9], [x + 8, y + 9], [x + 6, y + 13 + hash(c) * 6]]);
      poly(ctx, '#BAE6FD', [[x + 15, y + 9], [x + 19, y + 9], [x + 17, y + 12 + hash(c, 7) * 6]]);
    },
    // A broken masonry beam.
    siege(ctx, x, y, left, right, c) {
      rect(ctx, '#8D8178', x, y, T, 8); rect(ctx, '#B9ADA0', x, y, T, 2); rect(ctx, '#4E453F', x, y + 8, T, 2);
      rect(ctx, '#3B332E', x + 6 + Math.floor(hash(c) * 12), y + 2, 1, 6); rect(ctx, '#7C3F22', x + 2, y + 10, 4, hash(c, 2) * 6);
    },
    // An old tomb slab.
    crypt(ctx, x, y, left, right, c) {
      rect(ctx, '#A8957A', x, y, T, 8); rect(ctx, '#CDBB9C', x, y, T, 2); rect(ctx, '#5C4F3F', x, y + 8, T, 2);
      if (hash(c, 5) > 0.6) { disc(ctx, '#EDE4D0', x + 12, y + 13, 4); rect(ctx, '#2F2924', x + 10, y + 12, 2, 2); rect(ctx, '#2F2924', x + 13, y + 12, 2, 2); }
    }
  };

  function tile(ctx, map, st, t, c, r) {
    const x = c * T;
    const y = r * T;
    const v = hash(c, r);
    const open = map.get(c, r - 1) === 0 || map.get(c, r - 1) === 5;
    if (t === 1) {
      rect(ctx, st.dirtBody, x, y, T, T);
      rect(ctx, 'rgba(0,0,0,0.22)', x + 3 + v * 8, y + 8, 4, 4);
      rect(ctx, 'rgba(255,255,255,0.08)', x + 14, y + 13 + v * 5, 5, 3);
      if (open) {
        rect(ctx, st.dirtTop, x, y, T, 5);
        if (map.biome === 'frontier' || map.biome === 'jungle') {
          rect(ctx, st.dirtTop, x + 4, y - 2 - v * 3, 2, 3 + v * 3);
          rect(ctx, st.dirtTop, x + 15, y - 1 - v * 4, 2, 2 + v * 4);
        }
      }
    } else if (t === 2) {
      rect(ctx, st.rock, x, y, T, T);
      poly(ctx, 'rgba(255,255,255,0.11)', [[x + 2, y + 3], [x + 10 + v * 8, y + 2], [x + 6, y + 11]]);
      poly(ctx, 'rgba(0,0,0,0.28)', [[x + T, y + 8 + v * 8], [x + T, y + T], [x + 8 + v * 6, y + T]]);
      if (map.biome === 'volcano' && v > 0.86) rect(ctx, 'rgba(249,115,22,0.6)', x + 6, y + 12, 9, 2);
    } else if (t === 3) {
      if (map.biome === 'frontier') {
        // Palisade logs, pointed at the top.
        for (let i = 0; i < 3; i++) {
          rect(ctx, i % 2 ? '#8A5A2A' : '#9C6832', x + i * 8, y, 8, T);
          rect(ctx, '#4A2E14', x + i * 8 + 7, y, 1, T);
          if (map.get(c, r - 1) === 0) poly(ctx, '#B7823F', [[x + i * 8, y], [x + i * 8 + 4, y - 7], [x + i * 8 + 8, y]]);
        }
        rect(ctx, '#3F2813', x, y + 8, T, 3);
      } else {
        rect(ctx, '#8A5A2A', x, y, T, T); rect(ctx, '#B7823F', x + 2, y + 2, T - 4, 3);
        ctx.strokeStyle = '#4A2E14'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, T - 2, T - 2);
        ctx.beginPath(); ctx.moveTo(x + 2, y + 2); ctx.lineTo(x + T - 2, y + T - 2); ctx.stroke();
      }
    } else if (t === 4) {
      rect(ctx, map.biome === 'volcano' ? '#4B4340' : '#5B6678', x, y, T, T);
      rect(ctx, 'rgba(255,255,255,0.14)', x, y, T, 2);
      rect(ctx, 'rgba(0,0,0,0.35)', x, y + 11, T, 2); rect(ctx, 'rgba(0,0,0,0.35)', x, y + T - 2, T, 2);
      rect(ctx, 'rgba(0,0,0,0.35)', x + (r % 2 ? 5 : 16), y, 2, 11); rect(ctx, 'rgba(0,0,0,0.35)', x + (r % 2 ? 16 : 5), y + 13, 2, 9);
    } else if (t === 6) {
      rect(ctx, map.biome === 'volcano' ? '#1C1512' : '#172033', x, y, T, T);
      if (v > 0.5) rect(ctx, 'rgba(255,255,255,0.07)', x + 3 + v * 10, y + 4, 6, 4);
      rect(ctx, 'rgba(0,0,0,0.35)', x + 5, y + 14 + v * 5, 9, 3);
      if (open) rect(ctx, st.rock, x, y, T, 4);
    } else if (t === 5) {
      const style = PLATFORMS[map.biome] || PLATFORMS.frontier;
      style(ctx, x, y, map.get(c - 1, r) !== 5, map.get(c + 1, r) !== 5, c);
    }
  }

  /* ------------------------------------------------------------------ scenery of a level (world space) */

  const SCENERY = {
    tower(ctx, d) {
      const h = (d.h || 5) * T;
      rect(ctx, '#3F2A16', d.x - 22, d.y - h, 5, h); rect(ctx, '#3F2A16', d.x + 17, d.y - h, 5, h);
      ctx.strokeStyle = '#533718'; ctx.lineWidth = 3; ctx.beginPath();
      for (let y = d.y; y > d.y - h + 30; y -= 34) { ctx.moveTo(d.x - 19, y); ctx.lineTo(d.x + 19, y - 30); ctx.moveTo(d.x + 19, y); ctx.lineTo(d.x - 19, y - 30); }
      ctx.stroke();
      rect(ctx, '#4A3119', d.x - 28, d.y - h - 4, 56, 7);
      poly(ctx, '#7F1D1D', [[d.x - 32, d.y - h - 24], [d.x, d.y - h - 46], [d.x + 32, d.y - h - 24]]);
      rect(ctx, '#3F2A16', d.x - 24, d.y - h - 26, 4, 24); rect(ctx, '#3F2A16', d.x + 20, d.y - h - 26, 4, 24);
    },
    tent(ctx, d) {
      poly(ctx, '#B9A37B', [[d.x - 34, d.y], [d.x, d.y - 38], [d.x + 34, d.y]]);
      poly(ctx, '#8E7A55', [[d.x, d.y - 38], [d.x + 34, d.y], [d.x + 8, d.y]]);
      poly(ctx, '#2A1D10', [[d.x - 10, d.y], [d.x, d.y - 22], [d.x + 8, d.y]]);
      rect(ctx, '#C82333', d.x - 1, d.y - 50, 2, 13); rect(ctx, '#C82333', d.x + 1, d.y - 50, 10, 6);
    },
    banner(ctx, d, t) {
      const sway = Math.sin(t * 2 + d.x) * 2;
      rect(ctx, '#C9A227', d.x - 12, d.y - 46, 24, 3);
      poly(ctx, '#9F1D2C', [[d.x - 10, d.y - 44], [d.x + 10, d.y - 44], [d.x + 10 + sway, d.y - 8], [d.x + sway, d.y - 16], [d.x - 10 + sway, d.y - 8]]);
      rect(ctx, '#F3AF21', d.x - 2 + sway / 2, d.y - 38, 4, 16); rect(ctx, '#F3AF21', d.x - 6 + sway / 2, d.y - 34, 12, 4);
    },
    bush(ctx, d) {
      disc(ctx, '#2F5A27', d.x, d.y - 4, 9); disc(ctx, '#3D7031', d.x + 9, d.y - 3, 7); disc(ctx, '#3D7031', d.x - 8, d.y - 2, 6);
    },
    fern(ctx, d) {
      ctx.strokeStyle = '#2E7D4F'; ctx.lineWidth = 2; ctx.beginPath();
      for (const [dx, dy] of [[-14, -10], [-8, -17], [0, -20], [9, -16], [15, -8]]) { ctx.moveTo(d.x, d.y); ctx.quadraticCurveTo(d.x + dx * 0.4, d.y + dy, d.x + dx, d.y + dy * 0.7); }
      ctx.stroke();
    },
    tree(ctx, d) {
      const h = (d.h || 10) * T;
      const top = d.y - h;
      rect(ctx, '#2B1D14', d.x - 11, top, 22, h); rect(ctx, '#3D2A1C', d.x - 7, top, 6, h);
      poly(ctx, '#2B1D14', [[d.x - 26, d.y], [d.x - 11, d.y - 30], [d.x - 11, d.y]]);
      poly(ctx, '#2B1D14', [[d.x + 26, d.y], [d.x + 11, d.y - 30], [d.x + 11, d.y]]);
      for (const [dx, dy, r, color] of [[-34, 8, 30, '#0F3D2A'], [30, 2, 34, '#0F3D2A'], [0, -18, 38, '#14513A'], [-14, 2, 22, '#1C6B48'], [18, -8, 18, '#1C6B48']]) disc(ctx, color, d.x + dx, top + dy, r);
      ctx.strokeStyle = '#1F5C3B'; ctx.lineWidth = 2; ctx.beginPath();
      for (const dx of [-30, 26]) { ctx.moveTo(d.x + dx, top + 28); ctx.quadraticCurveTo(d.x + dx + 8, top + 70, d.x + dx, top + 96); }
      ctx.stroke();
    },
    water(ctx, d, t) {
      rect(ctx, '#0B3450', d.x, d.y, d.w, 6 * T);
      for (let i = 0; i < d.w; i += 16) rect(ctx, 'rgba(186,230,253,0.45)', d.x + i, d.y + Math.sin(t * 3 + i) * 2, 10, 2);
    },
    lava(ctx, d, t) {
      rect(ctx, 'rgba(249,115,22,0.16)', d.x, d.y - 48, d.w, 24); rect(ctx, 'rgba(249,115,22,0.3)', d.x, d.y - 24, d.w, 24);
      rect(ctx, '#C2410C', d.x, d.y, d.w, 3 * T);
      for (let i = 0; i < d.w; i += 14) {
        rect(ctx, '#FDBA74', d.x + i, d.y + Math.sin(t * 2.5 + i * 0.13) * 3, 9, 3);
        const rise = (t * 0.6 + hash(i, 9)) % 1;
        if (hash(i, 4) > 0.6) disc(ctx, 'rgba(253,224,71,0.8)', d.x + i, d.y - rise * 30 + 6, 2.5 * (1 - rise));
      }
    },
    furnace(ctx, d, t) {
      rect(ctx, '#3B241C', d.x - 30, d.y - 62, 60, 62);
      for (let y = d.y - 58; y < d.y; y += 12) for (let x = d.x - 28; x < d.x + 24; x += 16) rect(ctx, '#4E2F22', x + (y % 24 ? 4 : 0), y, 13, 9);
      rect(ctx, '#2A1712', d.x - 14, d.y - 112, 28, 50);
      disc(ctx, '#1A0B06', d.x, d.y - 24, 17); rect(ctx, '#1A0B06', d.x - 17, d.y - 24, 34, 18);
      const flame = 14 + Math.sin(t * 11 + d.x) * 4;
      poly(ctx, '#F97316', [[d.x - 13, d.y - 8], [d.x - 4, d.y - 8 - flame], [d.x, d.y - 14], [d.x + 6, d.y - 10 - flame], [d.x + 13, d.y - 8]]);
      rect(ctx, '#FDE047', d.x - 6, d.y - 12, 12, 4);
    },
    chain(ctx, d) {
      const len = (d.len || 8) * T;
      ctx.strokeStyle = '#6B7280'; ctx.lineWidth = 2;
      for (let i = 0; i < len; i += 10) ctx.strokeRect(d.x - (i % 20 ? 1 : 3), d.y + i, i % 20 ? 2 : 6, 8);
    },
    ropes(ctx, d) {
      rect(ctx, '#5B3A1E', d.x - 3, d.y - 26, 5, 34); rect(ctx, '#5B3A1E', d.x + d.w - 2, d.y - 26, 5, 34);
      ctx.strokeStyle = '#D9C49A'; ctx.lineWidth = 1.5; ctx.beginPath();
      ctx.moveTo(d.x, d.y - 23); ctx.quadraticCurveTo(d.x + d.w / 2, d.y - 8, d.x + d.w, d.y - 23);
      for (let i = 12; i < d.w; i += 12) { const k = i / d.w; ctx.moveTo(d.x + i, d.y - 23 + 30 * k * (1 - k)); ctx.lineTo(d.x + i, d.y); }
      ctx.stroke();
    },
    rampart(ctx, d) {
      for (let x = d.x; x < d.x + d.w; x += 18) { rect(ctx, '#3D4658', x + 3, d.y - 13, 11, 13); rect(ctx, '#56617A', x + 3, d.y - 13, 11, 2); }
    },
    keep(ctx, d) {
      const top = d.y - d.h;
      rect(ctx, '#171A33', d.x, top, d.w, d.h);
      for (let y = top, row = 0; y < d.y; y += 16, row++) {
        for (let x = d.x + (row % 2 ? 0 : 20); x < d.x + d.w - 34; x += 40) rect(ctx, hash(x, y) > 0.7 ? '#22264A' : '#1D2040', x + 2, y + 2, 36, 12);
      }
      for (let x = d.x; x < d.x + d.w; x += 30) rect(ctx, '#171A33', x, top - 14, 18, 14);
      for (let x = d.x + 4 * T; x < d.x + d.w - T; x += 10 * T) { rect(ctx, '#2C3158', x, top, 14, d.h); rect(ctx, '#3A4070', x, top, 4, d.h); }
    },
    window(ctx, d, t) {
      disc(ctx, '#0A0C1C', d.x, d.y - 14, 9); rect(ctx, '#0A0C1C', d.x - 9, d.y - 14, 18, 20);
      const glow = hash(d.x, 2) > 0.3 ? `rgba(251,191,36,${0.7 + Math.sin(t * 4 + d.x) * 0.15})` : '#334155';
      disc(ctx, glow, d.x, d.y - 14, 6); rect(ctx, glow, d.x - 6, d.y - 14, 12, 17);
      rect(ctx, '#0A0C1C', d.x - 1, d.y - 20, 2, 23); rect(ctx, '#0A0C1C', d.x - 6, d.y - 8, 12, 2);
    },
    torch(ctx, d, t) {
      disc(ctx, 'rgba(249,115,22,0.2)', d.x, d.y - 36, 20 + Math.sin(t * 9 + d.x) * 2);
      rect(ctx, '#57534E', d.x - 2, d.y - 34, 4, 14);
      poly(ctx, '#F97316', [[d.x - 5, d.y - 34], [d.x, d.y - 46 - Math.sin(t * 12 + d.x) * 2], [d.x + 5, d.y - 34]]);
      rect(ctx, '#FDE047', d.x - 2, d.y - 38, 4, 5);
    }
  };

  TileMap.prototype.render = function (ctx, camX, camY, viewW, viewH) {
    const st = BIOME_STYLES[this.biome] || BIOME_STYLES.frontier;
    if (this.decor) {
      const t = now();
      for (const d of this.decor) {
        if (d.x - 80 > camX + viewW || d.x + (d.w || 80) + 40 < camX) continue;
        ctx.save();
        SCENERY[d.t](ctx, d, t);
        ctx.restore();
      }
    }
    const cStart = Math.max(0, Math.floor(camX / T) - 1);
    const cEnd = Math.min(this.cols - 1, Math.ceil((camX + viewW) / T) + 1);
    const rStart = Math.max(0, Math.floor(camY / T) - 1);
    const rEnd = Math.min(this.rows - 1, Math.ceil((camY + viewH) / T) + 1);
    // Rows from the bottom up: what hangs under a platform or stands on a log is not painted over.
    for (let r = rEnd; r >= rStart; r--) {
      for (let c = cStart; c <= cEnd; c++) {
        const t = this.grid[this.idx(c, r)];
        if (t !== 0) tile(ctx, this, st, t, c, r);
      }
    }
  };

  /* ------------------------------------------------------------------ backgrounds (screen space) */

  // Repeat a motif across the screen, moving slower than the level. fn(x, index).
  function layer(game, w, speed, period, fn) {
    const off = game.camera.x * game.camera.zoom * speed;
    const first = Math.floor(off / period) - 1;
    for (let i = first; i * period - off < w + period; i++) fn(i * period - off, i);
  }

  function stars(ctx, w, h, count) {
    for (let i = 0; i < count; i++) {
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(now() * 0.8 + i));
      rect(ctx, '#FFF7D6', hash(i, 1) * w, hash(i, 2) * h * 0.45, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  function ridge(ctx, game, w, h, speed, period, base, height, color) {
    layer(game, w, speed, period, (x, i) => {
      const top = h * (base - height * (0.5 + hash(i, Math.round(speed * 100))));
      poly(ctx, color, [[x - period * 0.35, h], [x + period * 0.5, top], [x + period * 1.35, h]]);
    });
  }

  function clouds(ctx, game, w, h, color, y) {
    layer(game, w, 0.04, 380, (x, i) => {
      const drift = (now() * 6) % 380;
      const cy = h * (y + hash(i, 8) * 0.16);
      for (const [dx, dy, r] of [[0, 0, 22], [26, -8, 28], [56, 0, 20]]) disc(ctx, color, x + drift + dx, cy + dy, r * h / 720);
    });
  }

  const BACKGROUNDS = {
    frontier(ctx, game, w, h, u) {
      stars(ctx, w, h, 50);
      disc(ctx, 'rgba(255,243,196,0.85)', w * 0.8, h * 0.18, 34 * u);
      clouds(ctx, game, w, h, 'rgba(148,163,184,0.14)', 0.16);
      ridge(ctx, game, w, h, 0.08, 320, 0.66, 0.22, '#16306A');
      ridge(ctx, game, w, h, 0.16, 240, 0.76, 0.14, '#102552');
      // A distant fort with its palisade and watch fires.
      layer(game, w, 0.28, 620, (x, i) => {
        const g = h * 0.8;
        for (let p = 0; p < 300 * u; p += 14 * u) poly(ctx, '#0B1A3C', [[x + p, g], [x + p, g - 40 * u], [x + p + 7 * u, g - 52 * u], [x + p + 14 * u, g - 40 * u], [x + p + 14 * u, g]]);
        for (const tx of [30, 240]) {
          rect(ctx, '#0B1A3C', x + tx * u, g - 120 * u, 34 * u, 120 * u);
          poly(ctx, '#0B1A3C', [[x + (tx - 8) * u, g - 120 * u], [x + (tx + 17) * u, g - 150 * u], [x + (tx + 42) * u, g - 120 * u]]);
          rect(ctx, '#F59E0B', x + (tx + 13) * u, g - 104 * u, 8 * u, 12 * u);
          disc(ctx, 'rgba(249,115,22,0.3)', x + (tx + 17) * u, g - 98 * u, (16 + Math.sin(now() * 7 + i + tx) * 2) * u);
        }
        rect(ctx, '#0B1A3C', x, g, 300 * u, h);
      });
      layer(game, w, 0.42, 130, (x, i) => {
        const g = h * (0.84 + hash(i, 3) * 0.05);
        for (let k = 0; k < 3; k++) poly(ctx, '#08132C', [[x - (26 - k * 6) * u, g - k * 20 * u], [x, g - (46 + k * 20) * u], [x + (26 - k * 6) * u, g - k * 20 * u]]);
        rect(ctx, '#08132C', x - 26 * u, g, 52 * u, h);
      });
      rect(ctx, '#08132C', 0, h * 0.9, w, h * 0.1);
    },
    jungle(ctx, game, w, h, u) {
      stars(ctx, w, h, 30);
      disc(ctx, 'rgba(220,252,231,0.75)', w * 0.22, h * 0.2, 30 * u);
      ridge(ctx, game, w, h, 0.07, 280, 0.62, 0.18, '#0A3A2C');
      layer(game, w, 0.16, 110, (x, i) => {
        const top = h * (0.2 + hash(i, 4) * 0.2);
        rect(ctx, '#07291F', x, top, (10 + hash(i, 5) * 10) * u, h);
        disc(ctx, '#0B3B2A', x + 6 * u, top, (34 + hash(i, 6) * 22) * u);
      });
      layer(game, w, 0.32, 190, (x, i) => {
        rect(ctx, '#051C15', x, 0, (22 + hash(i, 7) * 14) * u, h);
        disc(ctx, '#0A3526', x, h * 0.04, 70 * u); disc(ctx, '#0A3526', x + 70 * u, 0, 56 * u);
        ctx.strokeStyle = '#0F4A33'; ctx.lineWidth = 3; ctx.beginPath();
        ctx.moveTo(x + 30 * u, 0); ctx.quadraticCurveTo(x + 60 * u, h * 0.2, x + 36 * u, h * (0.3 + hash(i, 8) * 0.2)); ctx.stroke();
      });
      layer(game, w, 0.45, 80, (x, i) => disc(ctx, '#041A12', x, h * 0.92, (36 + hash(i, 9) * 30) * u));
      for (let i = 0; i < 24; i++) {
        const fx = (hash(i, 11) * w + Math.sin(now() * 0.7 + i) * 30) % w;
        ctx.globalAlpha = Math.max(0, Math.sin(now() * 2 + i * 2));
        rect(ctx, '#D9F99D', fx, h * (0.45 + hash(i, 12) * 0.4) + Math.cos(now() + i) * 12, 3, 3);
      }
      ctx.globalAlpha = 1;
    },
    volcano(ctx, game, w, h, u) {
      layer(game, w, 0.06, 760, (x) => {
        const cx = x + 300 * u;
        poly(ctx, '#2A0E0E', [[cx - 330 * u, h], [cx - 50 * u, h * 0.3], [cx + 50 * u, h * 0.3], [cx + 330 * u, h]]);
        disc(ctx, 'rgba(249,115,22,0.28)', cx, h * 0.29, 60 * u);
        poly(ctx, '#F97316', [[cx - 50 * u, h * 0.3], [cx + 50 * u, h * 0.3], [cx + 30 * u, h * 0.325], [cx - 28 * u, h * 0.33]]);
        // Two streams of lava running down the slopes.
        ctx.strokeStyle = 'rgba(249,115,22,0.85)'; ctx.lineCap = 'round';
        for (const [side, len, width] of [[-1, 0.3, 9], [1, 0.22, 6]]) {
          ctx.lineWidth = width * u; ctx.beginPath(); ctx.moveTo(cx + side * 18 * u, h * 0.31);
          ctx.bezierCurveTo(cx + side * 62 * u, h * (0.31 + len * 0.3), cx + side * 30 * u, h * (0.31 + len * 0.6), cx + side * 110 * u, h * (0.31 + len));
          ctx.stroke();
        }
        for (let k = 0; k < 6; k++) {
          const rise = (now() * 0.12 + k / 6) % 1;
          disc(ctx, `rgba(68,48,48,${0.5 * (1 - rise)})`, cx + Math.sin(k * 2 + now() * 0.4) * 30 * u + rise * 60 * u, h * (0.27 - rise * 0.22), (22 + rise * 44) * u);
        }
      });
      // Foundry chimneys and lit arches.
      layer(game, w, 0.3, 300, (x, i) => {
        const g = h * 0.74;
        rect(ctx, '#1A0907', x + 20 * u, g - (110 + hash(i, 2) * 90) * u, 30 * u, h);
        rect(ctx, '#1A0907', x + 70 * u, g - 40 * u, 160 * u, h);
        for (let a = 90; a < 220; a += 45) {
          disc(ctx, 'rgba(249,115,22,0.5)', x + a * u, g, 12 * u);
          rect(ctx, 'rgba(249,115,22,0.5)', x + (a - 12) * u, g, 24 * u, 22 * u);
        }
      });
      for (let i = 0; i < 40; i++) {
        const rise = (now() * (0.05 + hash(i, 3) * 0.08) + hash(i, 4)) % 1;
        rect(ctx, i % 3 ? '#F97316' : '#FDE047', hash(i, 5) * w + Math.sin(now() + i) * 14, h * (1 - rise), 2, 2);
      }
    },
    citadel(ctx, game, w, h, u) {
      stars(ctx, w, h, 70);
      disc(ctx, 'rgba(226,232,240,0.85)', w * 0.72, h * 0.17, 38 * u);
      disc(ctx, 'rgba(30,27,75,0.9)', w * 0.72 + 16 * u, h * 0.17 - 8 * u, 32 * u);
      clouds(ctx, game, w, h, 'rgba(99,102,241,0.13)', 0.2);
      layer(game, w, 0.1, 250, (x, i) => {
        const top = h * (0.34 + hash(i, 2) * 0.2);
        rect(ctx, '#141238', x, top, 70 * u, h);
        poly(ctx, '#2A1440', [[x - 8 * u, top], [x + 35 * u, top - 60 * u], [x + 78 * u, top]]);
        rect(ctx, 'rgba(251,191,36,0.55)', x + 30 * u, top + 30 * u, 8 * u, 16 * u);
        rect(ctx, '#141238', x + 70 * u, h * 0.66, 180 * u, h);
      });
      layer(game, w, 0.3, 360, (x, i) => {
        const g = h * 0.72;
        rect(ctx, '#0E0C28', x, g, 360 * u, h);
        for (let m = 0; m < 360; m += 30) rect(ctx, '#0E0C28', x + m * u, g - 16 * u, 18 * u, 16 * u);
        rect(ctx, '#0E0C28', x + 40 * u, g - 120 * u, 56 * u, 130 * u);
        for (let m = 40; m < 96; m += 20) rect(ctx, '#0E0C28', x + m * u, g - 134 * u, 12 * u, 14 * u);
        const sway = Math.sin(now() * 1.5 + i) * 4 * u;
        poly(ctx, '#7F1D2D', [[x + 56 * u, g - 104 * u], [x + 80 * u, g - 104 * u], [x + 80 * u + sway, g - 46 * u], [x + 68 * u + sway, g - 58 * u], [x + 56 * u + sway, g - 46 * u]]);
        for (let a = 150; a < 330; a += 60) { disc(ctx, '#1E1B4B', x + a * u, g + 40 * u, 16 * u); rect(ctx, '#1E1B4B', x + (a - 16) * u, g + 40 * u, 32 * u, h); }
      });
    }
  };

  // Life added over the backgrounds of the four provinces.
  const EXTRAS = {
    sea(ctx, game, w, h, u) {
      clouds(ctx, game, w, h, 'rgba(236,230,216,0.16)', 0.12);
      disc(ctx, 'rgba(255,243,196,0.7)', w * 0.8, h * 0.16, 30 * u);
      layer(game, w, 0.12, 430, (x, i) => {
        const y = h * 0.56;
        poly(ctx, '#0B2746', [[x, y], [x + 120 * u, y], [x + 100 * u, y + 22 * u], [x + 18 * u, y + 22 * u]]);
        rect(ctx, '#0B2746', x + 56 * u, y - 90 * u, 5 * u, 90 * u);
        poly(ctx, 'rgba(236,230,216,0.55)', [[x + 61 * u, y - 86 * u], [x + (108 + Math.sin(now() + i) * 4) * u, y - 46 * u], [x + 61 * u, y - 16 * u]]);
      });
      for (let i = 0; i < 5; i++) {
        const gx = (hash(i, 1) * w + now() * (14 + i * 3)) % w;
        const gy = h * (0.2 + hash(i, 2) * 0.2) + Math.sin(now() * 2 + i) * 6;
        ctx.strokeStyle = 'rgba(236,230,216,0.7)'; ctx.lineWidth = 2; ctx.beginPath();
        ctx.moveTo(gx - 8, gy); ctx.quadraticCurveTo(gx - 4, gy - 6, gx, gy); ctx.quadraticCurveTo(gx + 4, gy - 6, gx + 8, gy); ctx.stroke();
      }
    },
    alps(ctx, game, w, h, u) {
      clouds(ctx, game, w, h, 'rgba(255,255,255,0.22)', 0.14);
      layer(game, w, 0.4, 100, (x, i) => {
        const g = h * (0.86 + hash(i, 3) * 0.08);
        poly(ctx, '#17324F', [[x - 24 * u, g], [x, g - (70 + hash(i, 4) * 40) * u], [x + 24 * u, g]]);
        rect(ctx, '#17324F', x - 24 * u, g, 48 * u, h);
      });
      for (let i = 0; i < 60; i++) {
        const fy = (hash(i, 5) * h + now() * (20 + hash(i, 6) * 30)) % h;
        rect(ctx, 'rgba(255,255,255,0.7)', (hash(i, 7) * w + Math.sin(now() + i) * 20) % w, fy, 2, 2);
      }
    },
    siege(ctx, game, w, h, u) {
      layer(game, w, 0.12, 340, (x, i) => {
        for (let k = 0; k < 7; k++) {
          const rise = (now() * 0.08 + k / 7 + hash(i, 2)) % 1;
          disc(ctx, `rgba(20,12,16,${0.55 * (1 - rise)})`, x + rise * 90 * u + Math.sin(k + now()) * 8, h * (0.55 - rise * 0.45), (14 + rise * 40) * u);
        }
      });
      layer(game, w, 0.4, 410, (x) => {
        const g = h * 0.82;
        rect(ctx, '#160B10', x, g, 210 * u, h);
        for (let m = 0; m < 210; m += 30) rect(ctx, '#160B10', x + m * u, g - 16 * u, 18 * u, 16 * u);
        ctx.strokeStyle = '#2A1710'; ctx.lineWidth = 4 * u; ctx.beginPath();
        ctx.moveTo(x + 230 * u, h); ctx.lineTo(x + 190 * u, g - 40 * u); ctx.moveTo(x + 256 * u, h); ctx.lineTo(x + 216 * u, g - 40 * u);
        for (let k = 0; k < 6; k++) { ctx.moveTo(x + (192 + k * 6) * u, g - (32 - k * 22) * u); ctx.lineTo(x + (218 + k * 6) * u, g - (32 - k * 22) * u); }
        ctx.stroke();
      });
    },
    crypt(ctx, game, w, h, u) {
      layer(game, w, 0.4, 220, (x, i) => {
        for (let row = 0; row < 2; row++) {
          for (let k = 0; k < 3; k++) {
            const nx = x + (40 + k * 44) * u;
            const ny = h * (0.72 + row * 0.11);
            disc(ctx, '#0E0A08', nx, ny, 17 * u);
            if (hash(i * 7 + k, row) > 0.4) { disc(ctx, 'rgba(205,187,156,0.45)', nx, ny, 8 * u); rect(ctx, '#0E0A08', nx - 5 * u, ny - 2 * u, 4 * u, 4 * u); rect(ctx, '#0E0A08', nx + u, ny - 2 * u, 4 * u, 4 * u); }
          }
        }
        rect(ctx, 'rgba(168,149,122,0.16)', x + 190 * u, 0, 18 * u, h);
        rect(ctx, 'rgba(168,149,122,0.22)', x + 184 * u, h * 0.5, 30 * u, 10 * u);
      });
    }
  };

  const previousBackground = Game.prototype.renderBackground;
  Game.prototype.renderBackground = function (ctx, w, h) {
    const biome = this.map ? this.map.biome : 'frontier';
    // Sized on the smaller side, so that a narrow phone is not filled by one tower.
    const u = Math.min(h, w * 1.1) / 720;
    const own = BACKGROUNDS[biome];
    ctx.save();
    if (own) {
      const st = BIOME_STYLES[biome];
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, st.skyTop);
      sky.addColorStop(1, st.skyBot);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      own(ctx, this, w, h, u);
    } else {
      previousBackground.call(this, ctx, w, h);
      if (EXTRAS[biome]) EXTRAS[biome](ctx, this, w, h, u);
    }
    ctx.restore();
  };
})();
