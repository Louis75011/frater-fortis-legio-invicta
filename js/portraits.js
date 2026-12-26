// Large portraits of the eight heroes and the nine bosses, drawn by code on a 240 x 240 frame.
// Used by the hero selection, the Codex and the boss entrances. Loaded after the other additions.
(function () {
  'use strict';

  const rect = (c, color, x, y, w, h) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  const poly = (c, color, points) => {
    c.fillStyle = color;
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
  };
  const oval = (c, color, x, y, rx, ry) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); };
  const line = (c, color, width, points) => {
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  };
  const arc = (c, color, width, x, y, r, a, b) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); };

  // Medallion behind every portrait: coloured halo and slow rays.
  function backdrop(c, color, t) {
    const g = c.createRadialGradient(120, 105, 10, 120, 120, 165);
    g.addColorStop(0, color);
    g.addColorStop(1, '#080C1E');
    rect(c, g, 0, 0, 240, 240);
    c.save();
    c.translate(120, 112);
    c.rotate(t * 0.12);
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      poly(c, 'rgba(255,243,196,0.07)', [[0, 0], [180, -18], [180, 18]]);
    }
    c.restore();
  }

  function frame(c) {
    c.strokeStyle = '#F3AF21'; c.lineWidth = 6; c.strokeRect(3, 3, 234, 234);
    c.strokeStyle = '#7A5210'; c.lineWidth = 2; c.strokeRect(9, 9, 222, 222);
  }

  /* ------------------------------------------------------------------ heroes */

  // Shoulders, breastplate, neck and face shared by the heroes; each then adds what is his own.
  function bust(c, o) {
    const w = o.broad || 0;
    poly(c, o.cape || '#7F1D1D', [[30 - w, 240], [52 - w, 162], [188 + w, 162], [214 + w, 240]]);
    poly(c, o.armor, [[46 - w, 240], [58 - w, 176], [90, 156], [150, 156], [182 + w, 176], [194 + w, 240]]);
    poly(c, 'rgba(0,0,0,0.25)', [[120, 170], [182 + w, 176], [194 + w, 240], [120, 240]]);
    oval(c, o.pauldron || o.trim, 56 - w, 182, 27, 19);
    oval(c, o.pauldron || o.trim, 184 + w, 182, 27, 19);
    oval(c, 'rgba(255,255,255,0.3)', 50 - w, 174, 12, 6);
    rect(c, o.shade, 102, 134, 36, 30);
    const jaw = o.jaw || 0;
    poly(c, o.skin, [[82, 76], [158, 76], [160, 116], [146 + jaw, 144], [128, 154], [112, 154], [94 - jaw, 144], [80, 116]]);
    poly(c, 'rgba(0,0,0,0.14)', [[134, 76], [158, 76], [160, 116], [146 + jaw, 144], [128, 154], [134, 120]]);
    oval(c, o.skin, 80, 108, 7, 12);
    oval(c, o.skin, 160, 108, 7, 12);
  }

  function face(c, o, t) {
    const blink = (t + (o.seed || 0)) % 3.4 < 0.12;
    for (const x of [103, 137]) {
      if (blink) rect(c, '#2A1B10', x - 7, 103, 14, 2);
      else { oval(c, '#FFF', x, 104, 7, 4.5); oval(c, o.iris || '#3B2314', x + 1, 104, 3.5, 4); rect(c, '#FFF', x + 1, 102, 2, 2); }
    }
    line(c, o.brow, 5, [[93, 96], [112, o.frown ? 99 : 94]]);
    line(c, o.brow, 5, [[147, 96], [128, o.frown ? 99 : 94]]);
    line(c, 'rgba(90,40,20,0.55)', 3, [[120, 104], [116, 121], [124, 122]]);
    if (o.smile) arc(c, '#7A3420', 3.5, 120, 130, 12, 0.2, Math.PI - 0.2);
    else line(c, '#7A3420', 3.5, [[108, 136], [120, 135], [132, 136]]);
  }

  // Roman helmet with cheek guards and a crest.
  function helm(c, metal, trim, crest) {
    if (crest) {
      for (let i = -6; i <= 6; i++) {
        const x = 120 + i * 9;
        line(c, crest, 8, [[x * 0.6 + 48, 58], [x, 18 + Math.abs(i) * 3.4]]);
      }
    }
    poly(c, metal, [[76, 84], [80, 58], [98, 42], [142, 42], [160, 58], [164, 84]]);
    poly(c, 'rgba(255,255,255,0.3)', [[88, 62], [100, 48], [116, 46], [104, 62]]);
    rect(c, trim, 74, 80, 92, 9);
    poly(c, metal, [[76, 89], [89, 89], [88, 122], [96, 144], [84, 136], [76, 112]]);
    poly(c, metal, [[164, 89], [151, 89], [152, 122], [144, 144], [156, 136], [164, 112]]);
    oval(c, trim, 120, 66, 8, 8);
  }

  function mustache(c, color) {
    poly(c, color, [[120, 123], [138, 126], [150, 138], [132, 135], [120, 132], [108, 135], [90, 138], [102, 126]]);
  }

  const HEROES = {
    guillaumus(c, h, t) {
      backdrop(c, '#7F1D2D', t);
      line(c, '#2B303A', 15, [[190, 230], [214, 84]]); line(c, h.colors.trim, 5, [[208, 118], [216, 70]]);
      bust(c, { ...h.colors, shade: '#D9A066', cape: '#8E131E', armor: h.colors.armor });
      face(c, { brow: h.colors.hair, frown: true, smile: false }, t);
      rect(c, 'rgba(59,35,20,0.28)', 100, 140, 40, 10);
      helm(c, '#B6BFCC', h.colors.trim, '#C82333');
      rect(c, h.colors.trim, 96, 188, 48, 7); poly(c, h.colors.trim, [[120, 198], [134, 214], [120, 232], [106, 214]]);
    },
    florianus(c, h, t) {
      backdrop(c, '#14306A', t);
      line(c, '#1F2430', 24, [[14, 236], [64, 150]]); oval(c, '#111827', 66, 146, 15, 15); oval(c, '#475569', 66, 146, 7, 7);
      bust(c, { ...h.colors, shade: '#C68C58', cape: '#0B1A45', broad: 14, jaw: 12 });
      face(c, { brow: h.colors.hair, frown: true, seed: 1 }, t);
      poly(c, h.colors.hair, [[82, 118], [96, 130], [120, 126], [144, 130], [158, 118], [154, 148], [136, 164], [104, 164], [86, 148]]);
      line(c, '#7A3420', 3.5, [[108, 139], [132, 139]]);
      poly(c, h.colors.hair, [[78, 88], [82, 56], [104, 46], [140, 46], [160, 60], [162, 90], [150, 72], [90, 72]]);
      rect(c, h.colors.band, 78, 72, 84, 10);
      line(c, '#B5564A', 3, [[145, 90], [134, 120]]);
      rect(c, h.colors.trim, 74, 190, 92, 8); for (let i = 0; i < 5; i++) oval(c, '#C82333', 84 + i * 18, 212, 6, 9);
    },
    emilius(c, h, t) {
      backdrop(c, '#0B4A72', t);
      bust(c, { ...h.colors, shade: '#D9A066', cape: '#082F49', pauldron: '#E2E8F0' });
      face(c, { brow: '#94A3B8', seed: 2 }, t);
      poly(c, h.colors.hair, [[78, 92], [76, 50], [96, 58], [100, 34], [118, 52], [138, 30], [142, 54], [166, 46], [162, 92], [150, 70], [90, 70]]);
      poly(c, '#0F172A', [[76, 94], [164, 94], [160, 116], [128, 116], [120, 108], [112, 116], [80, 116]]);
      const glow = 0.7 + Math.sin(t * 4) * 0.2;
      poly(c, `rgba(56,189,248,${glow})`, [[82, 99], [158, 99], [154, 111], [130, 111], [120, 103], [110, 111], [86, 111]]);
      rect(c, '#E0F2FE', 92, 101, 16, 3);
      oval(c, '#38BDF8', 120, 206, 17, 17); oval(c, '#E0F2FE', 120, 206, 8, 8);
      let x = 34, y = 70;
      const bolt = [[x, y]];
      for (let i = 0; i < 6; i++) { x += (i % 2 ? -9 : 14); y += 17 + Math.sin(t * 9 + i) * 4; bolt.push([x, y]); }
      line(c, 'rgba(186,230,253,0.85)', 4, bolt);
      line(c, 'rgba(186,230,253,0.6)', 3, [[206, 50], [194, 74], [212, 82], [198, 112]]);
    },
    luigus(c, h, t) {
      backdrop(c, '#0F5132', t);
      for (let i = 0; i < 4; i++) {
        const gx = [34, 204, 42, 198][i], gy = [70, 62, 150, 140][i] + Math.sin(t * 2 + i) * 7;
        oval(c, 'rgba(74,222,128,0.55)', gx, gy, 12, 14); poly(c, 'rgba(74,222,128,0.35)', [[gx - 12, gy + 4], [gx + 12, gy + 4], [gx + 4, gy + 32]]);
        rect(c, '#052E16', gx - 6, gy - 4, 4, 5); rect(c, '#052E16', gx + 2, gy - 4, 4, 5);
      }
      bust(c, { ...h.colors, shade: '#D9A066', cape: '#14532D', pauldron: '#334155' });
      line(c, '#1E293B', 9, [[84, 166], [104, 240]]); line(c, '#1E293B', 9, [[156, 166], [136, 240]]);
      face(c, { brow: h.colors.hair, smile: true, seed: 0.6 }, t);
      mustache(c, h.colors.hair);
      // A tall forage cap with goggles.
      poly(c, '#166534', [[76, 80], [78, 46], [100, 26], [146, 30], [164, 52], [164, 80]]);
      rect(c, '#14532D', 74, 76, 92, 11);
      for (const x of [101, 139]) { oval(c, '#334155', x, 60, 15, 13); oval(c, '#4ADE80', x, 60, 9, 8); rect(c, '#ECFDF5', x - 5, 55, 5, 4); }
      rect(c, '#334155', 114, 57, 12, 6);
    },
    super_marius(c, h, t) {
      backdrop(c, '#9A3412', t);
      bust(c, { ...h.colors, shade: '#D9A066', cape: '#7F1D1D', pauldron: '#DC2626', jaw: 6 });
      poly(c, h.colors.trim, [[76, 240], [84, 194], [156, 194], [164, 240]]);
      rect(c, h.colors.trim, 84, 164, 14, 36); rect(c, h.colors.trim, 142, 164, 14, 36);
      oval(c, '#FACC15', 91, 198, 7, 7); oval(c, '#FACC15', 149, 198, 7, 7);
      face(c, { brow: h.colors.hair, smile: true, iris: '#1D4ED8', seed: 1.4 }, t);
      oval(c, '#E8A87C', 120, 119, 11, 9);
      mustache(c, h.colors.hair);
      poly(c, h.colors.hair, [[80, 76], [78, 108], [90, 90], [88, 76]]); poly(c, h.colors.hair, [[160, 76], [162, 108], [150, 90], [152, 76]]);
      // A round cap with a golden laurel, no letter.
      poly(c, '#DC2626', [[72, 80], [76, 50], [98, 34], [142, 34], [164, 50], [168, 80]]);
      poly(c, '#B91C1C', [[72, 76], [168, 76], [178, 90], [120, 84], [62, 90]]);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) oval(c, '#FACC15', 120 + s * (6 + i * 7), 66 - i * 3.5, 5, 3);
      const fy = 190 + Math.sin(t * 3) * 6;
      oval(c, '#F97316', 206, fy, 17, 17); poly(c, '#F97316', [[194, fy - 10], [202, fy - 38], [214, fy - 10]]); oval(c, '#FDE047', 206, fy + 3, 9, 9);
    },
    ludovicus(c, h, t) {
      backdrop(c, '#1F4D36', t);
      for (let i = 0; i < 4; i++) rect(c, '#374151', 186 + i * 11, 128, 8, 112);
      rect(c, h.colors.trim, 182, 150, 52, 8); rect(c, h.colors.trim, 182, 204, 52, 8);
      bust(c, { ...h.colors, shade: '#D9A066', cape: '#14352A', broad: 8, jaw: 8 });
      face(c, { brow: h.colors.hair, frown: true, seed: 2.2 }, t);
      rect(c, 'rgba(74,50,31,0.4)', 92, 130, 56, 22); line(c, '#7A3420', 3.5, [[108, 137], [132, 135]]);
      line(c, '#8B6B3A', 6, [[130, 135], [156, 143]]); oval(c, '#F97316', 158, 144, 4, 4);
      helm(c, '#8A937F', h.colors.trim, null);
      rect(c, '#C82333', 112, 34, 16, 14);
      line(c, '#4B3A1E', 16, [[62, 168], [168, 240]]);
      for (let i = 0; i < 8; i++) { const x = 70 + i * 13, y = 171 + i * 9; line(c, '#F3AF21', 6, [[x + 5, y - 8], [x - 5, y + 6]]); }
    },
    maximus(c, h, t) {
      backdrop(c, '#7C4A03', t);
      line(c, '#3F4A38', 34, [[24, 210], [196, 128]]); oval(c, '#1F2937', 204, 125, 19, 21); poly(c, '#C82333', [[212, 108], [236, 112], [218, 132]]);
      bust(c, { ...h.colors, shade: '#A86E30', cape: '#3B1F06', broad: 18, jaw: 13, pauldron: '#E8B84A' });
      face(c, { brow: h.colors.hair, frown: true, seed: 0.3 }, t);
      poly(c, h.colors.hair, [[92, 134], [104, 128], [120, 132], [136, 128], [148, 134], [136, 158], [104, 158]]);
      line(c, '#5A2414', 3.5, [[108, 139], [132, 139]]);
      oval(c, '#111111', 120, 66, 42, 24); rect(c, h.colors.band, 77, 72, 86, 11);
      poly(c, h.colors.band, [[160, 74], [190, 66 + Math.sin(t * 5) * 6], [182, 88 + Math.sin(t * 5 + 1) * 5]]);
      oval(c, h.colors.trim, 120, 204, 20, 20); poly(c, h.colors.armor, [[120, 188], [126, 200], [138, 204], [126, 208], [120, 222], [114, 208], [102, 204], [114, 200]]);
    },
    seneca(c, h, t) {
      backdrop(c, '#3B3270', t);
      line(c, '#7A4928', 8, [[196, 240], [208, 44]]); arc(c, '#C9A227', 7, 196, 80, 40, -1.1, 1.1); line(c, '#38BDF8', 3, [[214, 46], [208, 114]]);
      bust(c, { ...h.colors, shade: '#D9A066', cape: '#0F2A6B', pauldron: '#ECE6D8' });
      poly(c, h.colors.trim, [[58, 180], [96, 158], [182, 240], [130, 240]]);
      face(c, { brow: '#B8B8B8', iris: '#1D4ED8', seed: 1.9 }, t);
      line(c, 'rgba(120,70,40,0.5)', 2, [[96, 84], [144, 84]]); line(c, 'rgba(120,70,40,0.5)', 2, [[102, 90], [138, 90]]);
      poly(c, '#D6D6D6', [[82, 112], [98, 132], [120, 126], [142, 132], [158, 112], [152, 152], [136, 178], [120, 188], [104, 178], [88, 152]]);
      line(c, '#7A3420', 3, [[110, 139], [130, 139]]);
      poly(c, h.colors.hair, [[78, 100], [80, 66], [94, 54], [92, 72], [86, 82]]); poly(c, h.colors.hair, [[162, 100], [160, 66], [146, 54], [148, 72], [154, 82]]);
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) oval(c, '#7C9A4E', 120 + s * (40 - i * 8), 70 - i * 3, 6, 3.5);
    }
  };

  /* ------------------------------------------------------------------ bosses */

  const eye = (c, x, y, r, color, t) => {
    oval(c, 'rgba(0,0,0,0.6)', x, y, r * 1.6, r * 1.2);
    c.globalAlpha = 0.75 + Math.sin(t * 5) * 0.25;
    oval(c, color, x, y, r, r * 0.65);
    c.globalAlpha = 1;
  };

  const BOSSES = {
    ferreus(c, t) {
      backdrop(c, '#1E3A8A', t);
      poly(c, '#475569', [[12, 240], [34, 168], [84, 148], [156, 148], [206, 168], [228, 240]]);
      for (let i = 0; i < 4; i++) rect(c, i % 2 ? '#64748B' : '#94A3B8', 40 + i * 4, 172 + i * 17, 160 - i * 8, 13);
      for (let i = -7; i <= 7; i++) line(c, '#C82333', 9, [[120 + i * 6, 56], [120 + i * 11, 10 + Math.abs(i) * 3]]);
      poly(c, '#94A3B8', [[64, 152], [62, 86], [86, 46], [154, 46], [178, 86], [176, 152], [150, 168], [90, 168]]);
      poly(c, 'rgba(255,255,255,0.3)', [[74, 88], [92, 54], [116, 52], [88, 96]]);
      rect(c, '#F3AF21', 58, 88, 124, 12);
      rect(c, '#0B1020', 76, 104, 88, 20); rect(c, '#0B1020', 112, 104, 16, 58);
      eye(c, 93, 113, 9, '#F87171', t); eye(c, 147, 113, 9, '#F87171', t + 1);
      for (const x of [80, 92, 148, 160]) rect(c, '#1E293B', x - 3, 138, 6, 18);
      for (const x of [68, 172]) for (const y of [78, 140]) oval(c, '#E2E8F0', x, y, 4, 4);
    },
    vipera(c, t) {
      backdrop(c, '#14532D', t);
      const spin = Math.cos(t * 17) * 116;
      line(c, 'rgba(229,231,235,0.8)', 6, [[120 - spin, 30], [120 + spin, 30]]); rect(c, '#9CA3AF', 114, 30, 12, 26);
      poly(c, '#14532D', [[20, 148], [42, 82], [88, 54], [152, 54], [198, 82], [220, 148], [186, 198], [54, 198]]);
      poly(c, '#166534', [[42, 82], [88, 54], [120, 54], [120, 198], [54, 198], [20, 148]]);
      // Cockpit and pilot with a serpent helm.
      poly(c, '#38BDF8', [[66, 90], [92, 68], [148, 68], [174, 90], [164, 140], [76, 140]]);
      poly(c, '#064E3B', [[94, 140], [96, 98], [120, 82], [144, 98], [146, 140]]);
      eye(c, 108, 104, 8, '#FDE047', t); eye(c, 132, 104, 8, '#FDE047', t + 0.5);
      poly(c, '#FFF', [[108, 122], [113, 122], [110, 136]]); poly(c, '#FFF', [[127, 122], [132, 122], [130, 136]]);
      poly(c, 'rgba(255,255,255,0.3)', [[76, 88], [94, 72], [108, 72], [80, 118]]);
      for (let i = 0; i < 9; i++) poly(c, '#F1F5F9', [[58 + i * 14, 160], [72 + i * 14, 160], [65 + i * 14, 178 + (i % 2) * 8]]);
      for (const x of [30, 210]) { rect(c, '#111827', x - 16, 150, 32, 22); oval(c, '#F97316', x, 161, 6, 6); }
      line(c, '#9CA3AF', 7, [[62, 198], [48, 228], [192, 228], [178, 198]]);
    },
    ignis(c, t) {
      backdrop(c, '#7C2D12', t);
      poly(c, '#1F120E', [[8, 240], [28, 120], [70, 92], [170, 92], [212, 120], [232, 240]]);
      rect(c, '#292524', 34, 44, 30, 70); rect(c, '#292524', 176, 44, 30, 70);
      for (const x of [49, 191]) for (let k = 0; k < 4; k++) { const rise = (t * 0.5 + k / 4) % 1; oval(c, `rgba(120,113,108,${0.7 * (1 - rise)})`, x + Math.sin(k + t) * 6, 40 - rise * 36, 9 + rise * 13, 9 + rise * 13); }
      poly(c, '#44403C', [[72, 96], [80, 50], [160, 50], [168, 96]]);
      rect(c, '#111827', 86, 64, 68, 22);
      eye(c, 101, 75, 9, '#FB923C', t); eye(c, 139, 75, 9, '#FB923C', t + 1);
      const heat = 0.75 + Math.sin(t * 6) * 0.25;
      oval(c, '#111827', 120, 160, 52, 46);
      oval(c, `rgba(249,115,22,${heat})`, 120, 162, 42, 36); oval(c, '#FDE047', 120, 170, 22 + Math.sin(t * 11) * 3, 19);
      for (let x = 92; x <= 148; x += 14) rect(c, '#292524', x - 3, 118, 6, 88);
      for (const [a, b, d, e] of [[40, 140, 66, 172], [56, 196, 40, 232], [196, 134, 174, 168], [182, 196, 204, 228]]) line(c, '#F97316', 4, [[a, b], [(a + d) / 2 + 9, (b + e) / 2], [d, e]]);
    },
    machina(c, t) {
      backdrop(c, '#4C0519', t);
      poly(c, '#111827', [[20, 196], [30, 96], [74, 60], [166, 60], [210, 96], [220, 196]]);
      poly(c, '#374151', [[52, 100], [84, 76], [156, 76], [188, 100], [176, 168], [64, 168]]);
      rect(c, '#C82333', 62, 104, 116, 14);
      eye(c, 120, 92, 14, '#EF4444', t);
      oval(c, '#030712', 120, 142, 27, 27); arc(c, '#9CA3AF', 7, 120, 142, 31, 0, Math.PI * 2);
      oval(c, `rgba(249,115,22,${0.5 + Math.sin(t * 4) * 0.3})`, 120, 142, 12, 12);
      for (const x of [42, 198]) {
        c.save(); c.translate(x, 200); c.rotate(t * (x < 120 ? 2 : -2));
        for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); poly(c, '#E2E8F0', [[24, -7], [52, 0], [24, 9]]); }
        oval(c, '#7F1D1D', 0, 0, 30, 30); rect(c, '#F3AF21', -26, -4, 52, 8); rect(c, '#F3AF21', -4, -26, 8, 52);
        c.restore();
      }
      for (const x of [58, 182]) { poly(c, '#6B7280', [[x - 10, 64], [x, 24], [x + 10, 64]]); }
      rect(c, '#F3AF21', 84, 182, 72, 8);
    },
    kassandrum(c, t) {
      backdrop(c, '#581C87', t);
      poly(c, '#3B0764', [[14, 240], [44, 120], [84, 150], [156, 150], [196, 120], [226, 240]]);
      poly(c, '#2A1206', [[66, 90], [52, 190], [86, 176], [154, 176], [188, 190], [174, 90]]);
      poly(c, '#991B1B', [[54, 240], [72, 168], [120, 152], [168, 168], [186, 240]]);
      line(c, '#F3AF21', 7, [[72, 170], [120, 196], [168, 170]]); oval(c, '#38BDF8', 120, 200, 9, 12);
      rect(c, '#E0AC69', 106, 134, 28, 30);
      poly(c, '#F1C27D', [[86, 72], [154, 72], [156, 112], [138, 142], [120, 152], [102, 142], [84, 112]]);
      for (const x of [104, 136]) { oval(c, '#FFF', x, 102, 9, 4.5); oval(c, '#DC2626', x, 102, 3.5, 4); }
      line(c, '#2A1206', 4, [[90, 92], [114, 97]]); line(c, '#2A1206', 4, [[150, 92], [126, 97]]);
      line(c, '#2A1206', 2.5, [[95, 99], [113, 100]]); line(c, '#2A1206', 2.5, [[145, 99], [127, 100]]);
      line(c, 'rgba(120,60,30,0.5)', 2.5, [[120, 104], [117, 119], [123, 119]]);
      poly(c, '#9F1239', [[104, 130], [114, 126], [120, 129], [126, 126], [136, 130], [120, 137]]);
      poly(c, '#2A1206', [[82, 86], [90, 58], [150, 58], [158, 86], [140, 70], [112, 72]]);
      poly(c, '#F3AF21', [[76, 68], [70, 24], [94, 46], [106, 12], [120, 42], [134, 12], [146, 46], [170, 24], [164, 68]]);
      for (const [x, y, k] of [[106, 30, 0], [134, 30, 1], [120, 58, 2]]) oval(c, k === 2 ? '#EF4444' : '#C084FC', x, y, 6, 6);
      const spark = 0.5 + Math.sin(t * 7) * 0.5;
      for (const [x, y] of [[36, 96], [204, 90], [30, 170]]) poly(c, `rgba(250,204,21,${spark})`, [[x, y - 14], [x + 4, y - 4], [x + 14, y], [x + 4, y + 4], [x, y + 14], [x - 4, y + 4], [x - 14, y], [x - 4, y - 4]]);
    },
    leviathan(c, t) {
      backdrop(c, '#0C4A6E', t);
      const sway = Math.sin(t * 2) * 6;
      for (let i = 0; i < 6; i++) oval(c, i % 2 ? '#0E7490' : '#155E75', 62 + Math.sin(i * 0.9) * 26 + sway * (i / 6), 224 - i * 24, 46 - i * 3, 26);
      for (let i = 0; i < 6; i++) oval(c, '#67E8F9', 76 + Math.sin(i * 0.9) * 26 + sway * (i / 6), 226 - i * 24, 15, 11);
      const x = 112 + sway;
      poly(c, '#22D3EE', [[x - 30, 70], [x - 66, 28], [x - 8, 52], [x + 8, 18], [x + 24, 56]]);
      poly(c, '#0E7490', [[x - 36, 66], [x + 22, 44], [x + 112, 80], [x + 108, 102], [x + 26, 98], [x - 22, 112]]);
      poly(c, '#155E75', [[x - 14, 116], [x + 32, 110], [x + 92, 128], [x + 84, 146], [x + 10, 146]]);
      eye(c, x + 32, 70, 12, '#FDE047', t);
      for (let i = 0; i < 6; i++) { poly(c, '#F8FAFC', [[x + 36 + i * 12, 98], [x + 44 + i * 12, 98], [x + 40 + i * 12, 113]]); poly(c, '#F8FAFC', [[x + 30 + i * 10, 119 + i * 2], [x + 38 + i * 10, 119 + i * 2], [x + 34 + i * 10, 106 + i * 2]]); }
      for (let i = 0; i < 10; i++) oval(c, 'rgba(186,230,253,0.7)', (i * 47) % 240, 236 - ((t * 34 + i * 31) % 120), 4, 4);
      for (let w = 0; w < 240; w += 40) arc(c, '#BAE6FD', 4, w + 20 + sway, 240, 22, Math.PI, Math.PI * 2);
    },
    gigas(c, t) {
      backdrop(c, '#1E4A6E', t);
      poly(c, '#475569', [[0, 240], [0, 130], [46, 76], [70, 140]]); poly(c, '#F1F5F9', [[31, 94], [46, 76], [58, 100], [46, 94]]);
      line(c, '#5B3A1E', 18, [[196, 240], [208, 66]]); poly(c, '#64748B', [[176, 26], [224, 20], [236, 70], [186, 82]]); poly(c, '#F1F5F9', [[176, 26], [224, 20], [226, 34], [180, 40]]);
      poly(c, '#78716C', [[14, 240], [32, 150], [78, 122], [162, 122], [208, 150], [226, 240]]);
      poly(c, '#C9A27E', [[72, 62], [88, 36], [152, 36], [168, 62], [166, 118], [74, 118]]);
      poly(c, '#57534E', [[68, 74], [112, 66], [112, 80]]); poly(c, '#57534E', [[172, 74], [128, 66], [128, 80]]);
      eye(c, 98, 86, 8, '#7DD3FC', t); eye(c, 142, 86, 8, '#7DD3FC', t + 1);
      oval(c, '#B4845E', 120, 101, 14, 13);
      poly(c, '#E2E8F0', [[72, 100], [104, 116], [120, 108], [136, 116], [168, 100], [176, 156], [154, 148], [146, 196], [128, 172], [118, 206], [104, 174], [88, 190], [86, 150], [64, 158]]);
      poly(c, '#F8FAFC', [[64, 62], [80, 26], [120, 14], [162, 28], [176, 62], [146, 44], [128, 54], [106, 40], [90, 56]]);
      for (let i = 0; i < 18; i++) oval(c, 'rgba(255,255,255,0.8)', (i * 53 + Math.sin(t + i) * 8) % 240, (i * 37 + t * 30) % 240, 2.5, 2.5);
    },
    turris(c, t) {
      backdrop(c, '#7F2D12', t);
      poly(c, '#78350F', [[46, 214], [60, 40], [180, 40], [194, 214]]);
      for (let y = 56; y < 210; y += 30) rect(c, '#92400E', 56 - (y - 40) / 14, y, 128 + (y - 40) / 7, 7);
      for (let x = 60; x < 180; x += 28) rect(c, '#451A03', x, 20, 18, 26);
      for (const x of [94, 146]) { rect(c, '#111827', x - 18, 76, 36, 18); eye(c, x, 85, 9, '#FDE047', t + x); }
      // The drawbridge is its jaw.
      const open = 8 + Math.abs(Math.sin(t * 2)) * 10;
      rect(c, '#1C1007', 82, 118, 76, 46);
      for (let i = 0; i < 6; i++) { poly(c, '#D6D3D1', [[84 + i * 12, 118], [94 + i * 12, 118], [89 + i * 12, 134]]); poly(c, '#D6D3D1', [[84 + i * 12, 164], [94 + i * 12, 164], [89 + i * 12, 152 - open / 4]]); }
      rect(c, '#451A03', 76, 164, 88, 8 + open);
      for (const x of [56, 184]) { oval(c, '#1C1917', x, 216, 24, 24); oval(c, '#57534E', x, 216, 10, 10); }
      line(c, '#C9A227', 4, [[120, 40], [120, 8]]); poly(c, '#C82333', [[122, 8], [156, 14 + Math.sin(t * 4) * 4], [122, 28]]);
      for (const x of [26, 214]) { const f = Math.sin(t * 10 + x) * 5; poly(c, '#F97316', [[x - 14, 240], [x - 6, 196 + f], [x, 216], [x + 8, 186 - f], [x + 16, 240]]); }
    },
    draco(c, t) {
      backdrop(c, '#3F1D0B', t);
      const flap = Math.sin(t * 3) * 10;
      for (const s of [-1, 1]) poly(c, '#7F1D1D', [[120 + s * 30, 130], [120 + s * 116, 34 + flap], [120 + s * 106, 112 + flap / 2], [120 + s * 118, 140], [120 + s * 86, 142], [120 + s * 90, 186]]);
      poly(c, '#14532D', [[62, 240], [84, 160], [156, 160], [178, 240]]);
      for (let y = 176; y < 240; y += 18) poly(c, '#FACC15', [[102, y], [138, y], [132, y + 12], [108, y + 12]]);
      for (const s of [-1, 1]) poly(c, '#E7E5E4', [[120 + s * 34, 74], [120 + s * 78, 14], [120 + s * 56, 88]]);
      poly(c, '#166534', [[66, 96], [88, 58], [152, 58], [174, 96], [156, 138], [142, 174], [98, 174], [84, 138]]);
      poly(c, '#15803D', [[96, 66], [144, 66], [136, 134], [104, 134]]);
      for (const s of [-1, 1]) { poly(c, '#052E16', [[120 + s * 12, 100], [120 + s * 50, 84], [120 + s * 42, 108]]); oval(c, '#FDE047', 120 + s * 30, 100, 10, 6); rect(c, '#111827', 118 + s * 30, 94, 4, 12); oval(c, '#052E16', 120 + s * 13, 146, 5, 7); }
      poly(c, '#450A0A', [[94, 162], [146, 162], [134, 196], [106, 196]]);
      for (let i = 0; i < 4; i++) poly(c, '#FFF', [[98 + i * 12, 162], [106 + i * 12, 162], [102 + i * 12, 176]]);
      for (let i = 0; i < 12; i++) { const k = (t * 1.3 + i / 12) % 1; oval(c, k < 0.4 ? '#FDE047' : '#F97316', 120 + Math.sin(i * 5) * k * 62, 188 + k * 52, 4 + k * 10, 4 + k * 10); }
    }
  };

  const BOSS_IDS = Object.keys(BOSSES);

  function draw(kind, c, w, h, id, t) {
    c.save();
    c.scale(w / 240, h / 240);
    c.beginPath();
    c.rect(0, 0, 240, 240);
    c.clip();
    if (kind === 'hero') HEROES[id](c, HERO_DATA[id] || HERO_DATA.guillaumus, t);
    else BOSSES[id](c, t);
    frame(c);
    c.restore();
  }

  window.FraterPortraits = {
    hero: (c, w, h, id, t = 0.5) => draw('hero', c, w, h, HEROES[id] ? id : 'guillaumus', t),
    boss: (c, w, h, id, t = 0.5) => draw('boss', c, w, h, id, t),
    heroes: Object.keys(HEROES),
    bosses: BOSS_IDS
  };

  /* ------------------------------------------------------------------ hero selection and Codex */

  const canvasOf = (size) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    return canvas;
  };

  const style = document.createElement('style');
  style.textContent = `
.hero-portrait{display:flex;gap:10px;align-items:center;margin-top:8px}
.hero-portrait canvas{width:150px;height:150px;flex:0 0 auto;border-radius:6px}
.hero-portrait p{margin:0;font-size:12px;line-height:1.5;color:#ECE6D8}
.hero-portrait strong{display:block;font-size:17px;color:#F3AF21}
.codex-portrait{width:168px;height:168px;flex:0 0 auto;border-radius:8px;align-self:center}
@media (max-width:600px){.hero-portrait canvas,.codex-portrait{width:104px;height:104px}}`;
  document.head.appendChild(style);

  function selection(boxId, heroId) {
    const pills = document.getElementById(boxId);
    if (!pills) return;
    let box = pills.parentNode.querySelector('.hero-portrait');
    if (!box) {
      box = document.createElement('div');
      box.className = 'hero-portrait';
      box.append(canvasOf(300), document.createElement('p'));
      pills.parentNode.appendChild(box);
    }
    const hero = HERO_DATA[heroId];
    const canvas = box.firstChild;
    canvas.getContext('2d').clearRect(0, 0, 300, 300);
    window.FraterPortraits.hero(canvas.getContext('2d'), 300, 300, heroId);
    canvas.setAttribute('aria-label', 'Portrait de ' + hero.name);
    box.lastChild.innerHTML = `<strong>${hero.name}</strong>${hero.role}<br>Arme : ${hero.weaponName}<br>Spécial : ${hero.specialName}`;
  }

  const previousCampaign = Game.prototype.openCampaignScreen;
  Game.prototype.openCampaignScreen = function () {
    previousCampaign.call(this);
    selection('p1-hero-pills', this.p1Hero);
    selection('p2-hero-pills', this.p2Hero);
  };

  const previousCodex = Game.prototype.populateCodex;
  Game.prototype.populateCodex = function (tab) {
    previousCodex.call(this, tab);
    const list = tab === 'heroes' ? Object.keys(HERO_DATA) : tab === 'enemies' ? ENEMY_CODEX.map((e) => e.id) : [];
    const entries = document.getElementById('codex-content').children;
    list.forEach((id, i) => {
      const boss = tab === 'enemies';
      if (boss && !BOSSES[id]) return;
      const canvas = canvasOf(336);
      canvas.className = 'codex-portrait';
      canvas.setAttribute('aria-label', 'Portrait');
      entries[i].insertBefore(canvas, entries[i].firstChild);
      window.FraterPortraits[boss ? 'boss' : 'hero'](canvas.getContext('2d'), 336, 336, id);
    });
  };
})();
