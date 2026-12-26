/*
 * Bande-annonce de Frater Fortis : les scènes, dessinées par le code du jeu (récit d'ouverture,
 * légionnaires, provinces, seigneurs de guerre). Le lecteur est commun à la salle (bande.js).
 */
(function () {
  'use strict';
  if (!window.SalleBande) return;

  const W = 960;
  const H = 540;
  const T = TILE_SIZE;
  const toile = document.createElement('canvas');
  toile.width = W;
  toile.height = H;
  const built = new Map();
  const niveau = (id) => {
    if (!built.has(id)) built.set(id, LevelBuilder.build(id));
    return built.get(id);
  };
  const HEROS = () => Object.keys(HERO_DATA);
  // the nine provinces of the campaign, without the arena
  const PROVINCES = () => window.FraterProvinces.ORDER.filter((id) => !niveau(id).isArena);

  // A view of a province through the game's own renderer; the game gets everything back after it.
  // k: where the camera stands along the level (0 to 1). fn draws in the coordinates of the level.
  function vue(g, id, k, fn, opts = {}) {
    const game = window.legioGame;
    const level = niveau(id);
    const avant = Object.assign({}, game);
    const zoom = opts.zoom || 1.35;
    const effW = W / zoom;
    const effH = H / zoom;
    const camera = new Camera();
    camera.zoom = zoom;
    camera.x = Math.max(0, level.map.cols * T - effW) * k;
    camera.y = level.groundY * T - effH * 0.8;
    Object.assign(game, {
      canvas: toile, ctx: toile.getContext('2d'), camera, state: 'victory', map: level.map,
      enemies: level.enemies, props: level.props, cages: level.cages, checkpoints: level.checkpoints,
      boss: opts.boss ? level.boss : null, heli: null, players: [], projectiles: [], particles: [],
      floatingTexts: [], shakeAmount: 0
    });
    try {
      game.render();
      if (fn) {
        const c = game.ctx;
        c.save();
        c.scale(zoom, zoom);
        c.translate(-Math.round(camera.x), -Math.round(camera.y));
        fn(c, camera, effW, level.groundY * T);
        c.restore();
      }
    } finally {
      Object.assign(game, avant);
    }
    g.drawImage(toile, 0, 0);
  }

  function soldat(c, id, x, y, sens, marche, taille = 1.3) {
    c.save();
    c.translate(x, y);
    c.scale(taille, taille);
    PixelRenderer.drawHero(c, 0, 0, sens, id, marche, 0, 0, 0);
    c.restore();
  }

  const buste = document.createElement('canvas');
  buste.width = buste.height = 360;
  function portrait(g, genre, id, x, y, cote, t) {
    const c = buste.getContext('2d');
    c.clearRect(0, 0, 360, 360);
    window.FraterPortraits[genre](c, 360, 360, id, t);
    g.drawImage(buste, x - cote / 2, y - cote / 2, cote, cote);
  }

  const PAR_PROVINCE = 1600;
  const scenes = [
    { duree: 10800, dessin(g, ms) {
      window.FraterOuverture.image(g, W, H, ms / 1000);
    } },
    { duree: 9500, dessin(g, ms, b) {
      vue(g, 0, 0.1);
      b.voile(0.72);
      const heros = HEROS();
      b.texte(`${heros.length} FRÈRES D'ARMES`, W / 2, 50, 30, '#F3AF21', 'Georgia, serif');
      heros.forEach((id, i) => {
        const s = b.pop((ms - 250 - i * 600) / 420);
        if (s <= 0) return;
        const x = 150 + (i % 4) * 220;
        const y = 150 + Math.floor(i / 4) * 242;
        portrait(g, 'hero', id, x, y, 156 * s, ms / 1000 + i);
        b.cartouche(x, y + 82, 204, HERO_DATA[id].name, HERO_DATA[id].role, i % 2 ? '#38BDF8' : '#F3AF21');
      });
    } },
    { duree: PAR_PROVINCE * 9, dessin(g, ms, b) {
      const ids = PROVINCES();
      const i = Math.min(ids.length - 1, Math.floor(ms / PAR_PROVINCE));
      const k = (ms - i * PAR_PROVINCE) / PAR_PROVINCE;
      const id = ids[i];
      const heros = HEROS();
      vue(g, id, 0.08 + (i % 4) * 0.17 + k * 0.1, (c, camera, effW, sol) => {
        const saut = Math.max(0, Math.sin(k * Math.PI * 1.4)) * 50;
        soldat(c, heros[(i * 2) % heros.length], camera.x + 90 + k * 200, sol - saut, 1, ms / 1000);
        soldat(c, heros[(i * 2 + 1) % heros.length], camera.x + 40 + k * 190, sol, 1, ms / 1000 + 0.2);
      });
      const lvl = CAMPAIGN_LEVELS[id];
      b.bandeau(lvl.title, `${lvl.code}. ${lvl.subtitle.split(' - ')[0]}`, '#F3AF21');
      b.fondu(k);
    } },
    { duree: 1900 * 9, dessin(g, ms, b) {
      const ids = PROVINCES();
      const i = Math.min(ids.length - 1, Math.floor(ms / 1900));
      const k = (ms - i * 1900) / 1900;
      const id = ids[i];
      const boss = niveau(id).boss;
      const carte = window.FraterEntrees[boss.bossStyle] || ['', '', '#F87171'];
      vue(g, id, 1);
      b.voile(0.6);
      const entree = b.ease(k / 0.3);
      portrait(g, 'boss', boss.bossStyle, W + 200 - entree * 450, 300, 330, ms / 1000);
      b.bandeau('LES SEIGNEURS DE GUERRE', `${i + 1} sur ${ids.length}`, '#F87171');
      b.texte(boss.name, 330, 270, 40, carte[2], 'Georgia, serif');
      b.texte(carte[0], 330, 316, 19, '#ECE6D8', 'sans');
      if (k > 0.35) b.texte(carte[1], 330, 366, 20, '#FDE68A', 'sans');
      b.fondu(k);
    } },
    { duree: 6000, dessin(g, ms, b) {
      vue(g, 3, 0.5);
      b.voile(0.72);
      b.grille(ms, 'CHOISISSEZ VOTRE COMBAT', [
        ['⚔️', 'Campagne', 'neuf provinces à libérer'],
        ['🛡️', 'À deux', 'sur le même écran'],
        ['🚩', 'Versus', 'zone et drapeau'],
        ['📜', 'Codex', 'héros et ennemis']
      ]);
    } },
    { duree: 0, dessin(g, ms, b) {
      vue(g, 0, 0.02, (c, camera, effW, sol) => {
        HEROS().forEach((id, i) => {
          const saut = Math.max(0, Math.sin(ms / 260 - i * 0.6)) * 30;
          soldat(c, id, camera.x + 80 + i * (effW - 160) / 7, sol - saut, i < 4 ? 1 : -1, ms / 1000 + i * 0.1, 1.5);
        });
      });
      b.voile(0.3);
      b.affiche(ms + 400, ['EN AVANT, LÉGION !', 'Frater Fortis : Legio Invicta'], 'In hoc signo vinces', 'Georgia, serif');
    } }
  ];

  // On a narrow phone the header has no room (the pause button would cover its neighbour): the menu button remains
  const style = document.createElement("style");
  style.textContent = "@media (max-width:700px){.sb-bouton.chip-btn{display:none}}";
  document.head.appendChild(style);

  window.SalleBande.init({
    titre: 'Frater Fortis : Legio Invicta',
    largeur: W,
    hauteur: H,
    boutons: [
      { dans: '#screen-title .menu-grid', avant: '#btn-portal', classe: 'roman-btn' },
      { dans: 'div:has(> #btn-mute-toggle)', avant: '#btn-mute-toggle', classe: 'chip-btn' }
    ],
    permis: () => Boolean(window.legioGame) && window.legioGame.state === 'menu' && !window.Salle.isOpen(),
    scenes
  });
})();
