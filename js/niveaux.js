// Levels I to IV, each drawn by hand with its own shape. Loaded after provinces.js.
// Rules kept by every level, so that no hero can ever be trapped:
//  - below the three top tiles of any ground lies bedrock: a blast never digs deeper than a jump;
//  - steps are three tiles at most (every hero jumps more than three), pits four tiles at most;
//  - whatever bars the way (palisade, portcullis, wall) can be shot down;
//  - under a low ceiling the floor is bedrock: no crater can open where one cannot stand up.
(function () {
  'use strict';

  const T = TILE_SIZE;
  const ROWS = 26;
  const GROUND = 18;           // spawn row and boss arena row of the four levels

  // Tile types: 1 earth, 2 rock, 3 timber, 4 dressed stone, 5 one-way platform, 6 bedrock.
  function base(levelId, cols) {
    const map = new TileMap(cols, ROWS, CAMPAIGN_LEVELS[levelId].biome);
    map.decor = [];
    const level = { map, enemies: [], props: [], cages: [], checkpoints: [], groundY: GROUND, isArena: false };
    const fill = (c0, c1, r0, r1, type) => {
      for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) map.set(c, r, type);
    };
    const api = {
      level, fill,
      // Ground from column c0 to c1 with its surface on `row`.
      ground(c0, c1, row = GROUND, top = 1) {
        fill(c0, c1, row, row, top);
        fill(c0, c1, row + 1, row + 2, top === 4 ? 4 : 2);
        fill(c0, c1, row + 3, ROWS - 1, 6);
      },
      // A pillar standing out of a pit, which nothing breaks.
      pillar(c0, c1, row = GROUND) { fill(c0, c1, row, ROWS - 1, 6); },
      plat(c0, c1, row) { fill(c0, c1, row, row, 5); },
      wall(c, r0, r1, type = 3) { fill(c, c, r0, r1, type); },
      foe(type, c, r = GROUND) { level.enemies.push(new Enemy(c * T, r * T, type)); },
      cage(c, r = GROUND) { level.cages.push(new Cage(c * T, r * T)); },
      flag(c, r = GROUND) { level.checkpoints.push(new Checkpoint(c * T, r * T)); },
      prop(c, r = GROUND, type = 'barrel') { level.props.push(new HazardProp(c * T, r * T, type)); },
      // Scenery only: drawn behind the tiles, never collides.
      deco(t, c, r = GROUND, extra = {}) { map.decor.push({ t, x: c * T, y: r * T, ...extra }); },
      finish(bossCol, config) {
        fill(0, 1, 0, ROWS - 1, 6);
        fill(map.cols - 2, map.cols - 1, 0, ROWS - 1, 6);
        level.boss = new Boss(bossCol * T, GROUND * T, config);
        level.boss.homeX = bossCol * T;
        level.heli = new ExtractionHeli((map.cols - 9) * T, GROUND * T);
        return level;
      }
    };
    return api;
  }

  /* I. VALLUM FERREUM: a frontier of palisades, rope bridges over two ravines and a fortified hill. */
  function vallum() {
    const b = base(0, 184);
    b.ground(2, 33);
    // Watch post and first outpost: a low palisade, a hut with a walkable roof.
    b.plat(11, 15, 15); b.deco('tower', 13, GROUND, { h: 5 });
    b.wall(21, 16, 17);
    b.plat(23, 24, 15); b.plat(26, 31, 12); b.deco('tent', 28);
    b.foe('hillardum', 17); b.foe('grunt', 27); b.foe('crux_joachimus', 31); b.foe('grenadier', 29, 12); b.prop(25);
    // First ravine: planks on both sides of a rock pillar.
    b.plat(34, 37, GROUND); b.pillar(38, 40); b.plat(41, 44, GROUND);
    b.deco('ropes', 34, GROUND, { w: 4 * T }); b.deco('ropes', 41, GROUND, { w: 4 * T });
    // The great watchtower (first captive at the top).
    b.ground(45, 92);
    b.flag(47);
    b.plat(49, 53, 15); b.plat(52, 56, 12); b.deco('tower', 54, GROUND, { h: 6 });
    b.cage(55, 12); b.foe('crux_joachimus', 52); b.foe('grunt', 50, 15);
    // The fort: two palisades and a walkway between them.
    b.wall(60, 15, 17); b.wall(74, 15, 17); b.plat(61, 73, 15);
    b.deco('banner', 60, 15); b.deco('banner', 74, 15);
    b.foe('grunt', 65); b.foe('hillardum', 70); b.foe('grenadier', 68, 15); b.foe('grunt', 72, 15); b.prop(63); b.prop(71, GROUND, 'canister');
    // A rock overhang: crawl under it, or climb over.
    b.fill(78, 85, 15, 16, 2); b.fill(77, 86, GROUND, GROUND, 6);
    b.foe('crux_joachimus', 82); b.foe('grunt', 83, 15);
    b.flag(90);
    // Second ravine.
    b.plat(93, 96, GROUND); b.pillar(97, 99); b.plat(100, 103, GROUND);
    b.deco('ropes', 93, GROUND, { w: 4 * T }); b.deco('ropes', 100, GROUND, { w: 4 * T });
    // The hill, two tiles at a time.
    b.ground(104, 110); b.ground(111, 116, 16); b.ground(117, 128, 14); b.ground(129, 133, 16); b.ground(134, 181);
    b.cage(107); b.deco('tent', 108);
    b.foe('crux_joachimus', 108); b.foe('grunt', 113, 16); b.foe('grenadier', 121, 14); b.foe('grunt', 126, 14); b.foe('hillardum', 131, 16);
    b.plat(120, 124, 11); b.foe('grunt', 122, 11); b.deco('tower', 118, 14, { h: 4 }); b.prop(119, 14);
    b.flag(137);
    // The gate of the Centurion.
    b.plat(143, 147, 15); b.deco('tower', 143, GROUND, { h: 7 }); b.deco('tower', 150, GROUND, { h: 7 });
    b.prop(160, GROUND, 'canister'); b.prop(174);
    b.plat(158, 161, 15); b.plat(172, 175, 15);
    for (let c = 4; c < 182; c += 9) if (!(c > 33 && c < 45) && !(c > 92 && c < 104)) b.deco('bush', c, c > 116 && c < 129 ? 14 : (c > 110 && c < 134 ? 16 : GROUND));
    return b.finish(166, { name: 'CENTURIO FERREUS', style: 'ferreus', hp: 620 });
  }

  /* II. SILVA UMBRAE: giant trees, a low swamp road and a high road on the branches. */
  function silva() {
    const b = base(1, 192);
    const tree = (c, r, h) => b.deco('tree', c, r, { h });
    b.ground(2, 22);
    tree(14, GROUND, 11); b.plat(9, 13, 15); b.plat(15, 19, 12); b.plat(9, 12, 9);
    b.foe('crux_joachimus', 19); b.foe('sniper', 17, 12);
    b.ground(23, 30, 16); b.ground(31, 36, 17);
    b.foe('pyro', 28, 16); b.foe('crux_joachimus', 33, 17); b.prop(25, 16);
    // The swamp: islands four tiles apart at most, branches above for the snipers.
    b.ground(40, 43, 17); b.ground(48, 52, 16); b.ground(57, 82);
    tree(42, 17, 9); tree(50, 16, 10); tree(56, 19, 12);
    b.plat(40, 44, 14); b.plat(46, 51, 12); b.plat(54, 58, 14);
    b.deco('water', 37, 21, { w: 3 * T }); b.deco('water', 44, 21, { w: 4 * T }); b.deco('water', 53, 21, { w: 4 * T });
    b.foe('sniper', 49, 12); b.foe('drone', 46, 9); b.foe('crux_joachimus', 50, 16);
    b.flag(60);
    tree(69, GROUND, 13); b.plat(63, 67, 15); b.plat(69, 74, 12); b.plat(75, 79, 15);
    b.cage(72, 12); b.foe('pyro', 66); b.foe('crux_joachimus', 76); b.foe('crux_joachimus', 80); b.foe('sniper', 77, 15); b.prop(71);
    // The ridge.
    b.ground(83, 88, 16); b.ground(89, 94, 14); b.ground(95, 102, 12); b.ground(103, 106, 15); b.ground(107, 111);
    tree(87, 16, 8); tree(99, 12, 7);
    b.foe('grunt', 91, 14); b.foe('sniper', 99, 12); b.foe('drone', 93, 8); b.foe('pyro', 105, 15); b.plat(96, 100, 9); b.prop(101, 12, 'canister');
    b.plat(112, 115, GROUND); b.deco('ropes', 112, GROUND, { w: 4 * T });
    // The deep forest: two storeys of boughs.
    b.ground(116, 189);
    b.flag(118);
    tree(124, GROUND, 12); tree(136, GROUND, 14); tree(147, GROUND, 11);
    b.plat(119, 127, 15); b.plat(130, 139, 12); b.plat(132, 141, 15); b.plat(144, 150, 15); b.plat(125, 129, 9);
    b.cage(127, 9);
    b.foe('crux_joachimus', 126); b.foe('sniper', 123, 15); b.foe('pyro', 134); b.foe('sniper', 137, 12); b.foe('drone', 133, 8);
    b.foe('crux_joachimus', 140); b.foe('crux_joachimus', 143); b.foe('drone', 148, 10); b.prop(122); b.prop(145, GROUND, 'canister');
    b.flag(153);
    // The clearing of the Vipera.
    tree(158, GROUND, 15); tree(188, GROUND, 15);
    b.plat(163, 166, 15); b.plat(178, 181, 15);
    b.prop(161, GROUND, 'canister'); b.prop(184);
    for (let c = 3; c < 188; c += 5) {
      const under = [[2, 22, 18], [23, 30, 16], [31, 36, 17], [40, 43, 17], [48, 52, 16], [57, 82, 18], [83, 88, 16], [89, 94, 14], [95, 102, 12], [103, 106, 15], [107, 111, 18], [116, 189, 18]]
        .find(([a, z]) => c >= a && c <= z);
      if (under) b.deco('fern', c, under[2]);
    }
    return b.finish(174, { name: 'CENTURIO VIPERA', style: 'vipera', hp: 850 });
  }

  // Ground of a single breakable tile.
  function fill_floor(b, c0, c1, row) {
    b.ground(c0, c1, row);
    b.fill(c0, c1, row + 1, ROWS - 1, 6);
  }

  /* III. FORNAX VULCANI: down into the forges, across two lakes of fire. */
  function fornax() {
    const b = base(2, 196);
    b.ground(2, 16); b.ground(17, 19, 19);
    // The forge floor is thin on bedrock: the first basalt pillar stays within a jump.
    fill_floor(b, 20, 40, 20);
    b.deco('furnace', 9); b.deco('chain', 6, 4, { len: 8 }); b.deco('chain', 14, 4, { len: 10 });
    // The first forge under its vault.
    b.fill(23, 37, 14, 15, 2); b.deco('furnace', 25, 20); b.deco('furnace', 34, 20);
    b.foe('pyro', 24, 20); b.foe('shield', 31, 20); b.foe('grenadier', 28, 14); b.foe('grunt', 36, 20); b.prop(21, 20); b.prop(29, 20, 'canister');
    b.plat(20, 22, 17); b.plat(38, 40, 17);
    // First lake: basalt pillars, with chains for the bold.
    b.deco('lava', 41, 23, { w: 25 * T });
    b.pillar(45, 48, 19); b.pillar(52, 55, 18); b.pillar(59, 62, 19);
    b.plat(48, 50, 15); b.plat(55, 57, 14);
    b.deco('chain', 48, 3, { len: 12 }); b.deco('chain', 50, 3, { len: 12 }); b.deco('chain', 55, 3, { len: 11 }); b.deco('chain', 57, 3, { len: 11 });
    b.foe('drone', 50, 11); b.foe('grenadier', 53, 18);
    // The casting hall: two galleries.
    b.ground(66, 96);
    b.flag(69);
    b.plat(72, 79, 15); b.plat(83, 90, 15); b.plat(77, 85, 12);
    b.cage(81, 12); b.deco('furnace', 75); b.deco('furnace', 88);
    b.foe('shield', 76); b.foe('pyro', 85); b.foe('grenadier', 74, 15); b.foe('grenadier', 87, 15); b.foe('shield', 93); b.prop(80); b.prop(91, GROUND, 'canister');
    // The furnace stairs.
    b.ground(97, 102, 16); b.ground(103, 111, 14); b.ground(112, 115, 16); b.ground(116, 122);
    b.plat(105, 109, 11); b.cage(108, 11);
    b.foe('pyro', 100, 16); b.foe('shield', 108, 14); b.foe('drone', 103, 8); b.foe('pyro', 114, 16); b.prop(104, 14);
    b.deco('chain', 101, 3, { len: 7 }); b.deco('chain', 112, 3, { len: 9 });
    b.flag(119);
    // Second lake: a low road of basalt, a high road of chains.
    b.deco('lava', 123, 23, { w: 26 * T });
    b.pillar(123, 125, 18); b.pillar(129, 132, 18); b.pillar(136, 139, 19); b.pillar(143, 145, 18);
    b.plat(126, 129, 14); b.plat(134, 138, 13); b.plat(142, 146, 14);
    b.deco('chain', 126, 2, { len: 12 }); b.deco('chain', 138, 2, { len: 11 }); b.deco('chain', 146, 2, { len: 12 });
    b.foe('grenadier', 131, 18); b.foe('drone', 134, 9); b.foe('grunt', 144, 14);
    b.ground(146, 193);
    b.cage(152); b.flag(155);
    // The floor of the Colossus.
    b.plat(163, 166, 15); b.plat(185, 188, 15);
    b.deco('furnace', 160); b.deco('furnace', 178); b.deco('furnace', 191);
    b.prop(164, GROUND, 'canister'); b.prop(188);
    return b.finish(175, { name: 'IGNIS COLOSSUS', style: 'ignis', hp: 1100 });
  }

  /* IV. ARX FRATRUM: moat, curtain wall, keep of three floors, rampart, inner court. */
  function arx() {
    const b = base(3, 204);
    b.ground(2, 25, GROUND, 4);
    b.wall(19, 16, 17, 4); b.deco('rampart', 19, 16, { w: T });
    b.foe('shield', 16); b.foe('praetorian', 23); b.prop(12);
    // The moat.
    b.plat(26, 29, GROUND); b.pillar(30, 31); b.plat(32, 35, GROUND);
    b.deco('water', 26, 22, { w: 10 * T }); b.deco('ropes', 26, GROUND, { w: 4 * T }); b.deco('ropes', 32, GROUND, { w: 4 * T });
    b.ground(36, 200, GROUND, 4);
    b.flag(38);
    // Curtain wall: break the portcullis, or climb the stairs to the wall walk.
    b.fill(46, 50, 12, 14, 4); b.wall(48, 15, 17, 3);
    b.plat(39, 41, 15); b.plat(43, 45, 12); b.plat(51, 53, 15);
    b.cage(49, 12); b.deco('banner', 46, 12); b.deco('banner', 51, 12); b.deco('rampart', 46, 12, { w: 5 * T });
    b.foe('sniper', 47, 12); b.foe('shield', 44);
    // The court of the barracks.
    b.plat(57, 63, 15); b.plat(68, 74, 14); b.plat(65, 66, 16);
    b.foe('praetorian', 58); b.foe('pyro', 64); b.foe('sniper', 60, 15); b.foe('praetorian', 70, 14); b.foe('shield', 76); b.foe('drone', 66, 9);
    b.prop(61); b.prop(73, GROUND, 'canister'); b.deco('banner', 56, 12); b.deco('banner', 77, 12);
    b.flag(81);
    // The keep: three floors, thick walls above the doors, crates between the rooms.
    b.fill(85, 86, 9, 14, 4); b.fill(127, 128, 9, 14, 4);
    b.plat(87, 126, 15); b.plat(90, 101, 12); b.plat(108, 123, 12); b.plat(97, 112, 9);
    b.wall(99, 16, 17, 3); b.wall(114, 16, 17, 3);
    b.deco('keep', 85, GROUND, { w: 44 * T, h: 11 * T });
    for (const c of [90, 95, 104, 110, 119, 124]) b.deco('window', c, 11);
    for (const c of [92, 106, 121]) b.deco('torch', c, 17);
    b.cage(106, 9);
    b.foe('shield', 93); b.foe('praetorian', 105); b.foe('pyro', 120); b.foe('sniper', 95, 12); b.foe('praetorian', 117, 12);
    b.foe('shield', 110, 15); b.foe('sniper', 101, 9); b.foe('drone', 122, 7);
    b.prop(103); b.prop(118, 15, 'canister'); b.prop(91, 15);
    b.flag(133);
    // The rampart, broken in its middle.
    b.ground(137, 148, 15, 4);
    for (let c = 149; c <= 152; c++) for (let r = 0; r < ROWS; r++) b.level.map.set(c, r, 0);
    b.plat(149, 152, 15); b.ground(153, 162, 15, 4);
    b.deco('rampart', 137, 15, { w: 12 * T }); b.deco('rampart', 153, 15, { w: 10 * T });
    b.cage(158, 15);
    b.foe('praetorian', 141, 15); b.foe('sniper', 147, 15); b.foe('shield', 155, 15); b.foe('praetorian', 161, 15); b.foe('drone', 150, 9);
    b.flag(168);
    // The inner court of the war machine.
    b.plat(172, 175, 15); b.plat(194, 197, 15);
    b.deco('banner', 170, 10); b.deco('banner', 184, 10); b.deco('banner', 198, 10);
    b.prop(176, GROUND, 'canister'); b.prop(199);
    return b.finish(187, { name: 'MACHINA BELLI', style: 'machina', hp: 1350 });
  }

  const BUILDERS = { 0: vallum, 1: silva, 2: fornax, 3: arx };
  const previous = LevelBuilder.build;
  LevelBuilder.build = (levelId) => (BUILDERS[levelId] ? BUILDERS[levelId]() : previous(levelId));
})();
