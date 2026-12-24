// On-screen tutorial: the bubbles of each kind of play (drawn by js/socle.js).
// Every rule stated here comes from the game code: check it again when a rule changes.
(function () {
  'use strict';

  const PAD_MOVE = 'Stick ou croix pour avancer, A pour sauter.';
  const TOUCH_MOVE = '◀ ▶ pour avancer, SAUT pour sauter.';
  // Aiming (1.5.0): the same words on every screen of the guide.
  const PAD_AIM = 'Visez en haut avec le stick gauche tout en marchant, ou librement avec le stick droit.';
  const TOUCH_AIM = 'Les coins de la croix (↖ ↗ ↙ ↘) font avancer en visant en haut ou en bas, ▲ vise en haut.';

  const padCount = () => (navigator.getGamepads
    ? Array.from(navigator.getGamepads()).filter(p => p && p.connected).length : 0);

  // Device in use: 'pad' | 'touch' | 'keys'.
  function device(game) {
    const input = game.input;
    if (padCount() && (input.padActive() || input.lastDevice === 'pad')) return 'pad';
    return input.shouldShowMobileHUD() ? 'touch' : 'keys';
  }

  /* ----- Targets: viewport rectangles of things drawn on the canvas ----- */
  function onCanvas(game, x, y, w, h) {
    const box = game.canvas.getBoundingClientRect();
    const sx = box.width / game.canvas.width;
    const sy = box.height / game.canvas.height;
    return { x: box.left + x * sx, y: box.top + y * sy, w: w * sx, h: h * sy };
  }

  function inWorld(game, x, y, w, h) {
    const camera = game.camera;
    return onCanvas(game, (x - camera.x) * camera.zoom, (y - camera.y) * camera.zoom, w * camera.zoom, h * camera.zoom);
  }

  function around(game, bodies, height) {
    const living = bodies.filter(b => !b.dead);
    if (!living.length) return null;
    const left = Math.min(...living.map(b => b.x)) - 16;
    const right = Math.max(...living.map(b => b.x)) + 22;
    const top = Math.min(...living.map(b => b.y)) - height;
    const bottom = Math.max(...living.map(b => b.y)) + 4;
    return inWorld(game, left, top, right - left, bottom - top);
  }

  /* ----- Controls, named for the device in use. who: 'p1' | 'p2' | 'both' ----- */
  function keys(game, player, alone) {
    if (player === 'p2') return { move: '← →', jump: '↑', down: '↓', fire: 'K', melee: 'L', special: 'M', aimUp: 'I', aimDown: 'N' };
    const attack = { fire: 'F', melee: 'G', special: 'H', aimUp: 'R', aimDown: 'V' };
    const preset = game.input.keyPreset;
    if (preset === 'solo_arrows' && alone) return { move: '← →', jump: '↑', down: '↓', ...attack };
    return preset === 'qwerty'
      ? { move: 'A D', jump: 'W', down: 'S', ...attack }
      : { move: 'Q D', jump: 'Z', down: 'S', ...attack };
  }

  // The second player only gets a pad when two are connected.
  function single(game, who) {
    const dev = device(game);
    if (who !== 'p2') return dev;
    return dev === 'pad' && padCount() > 1 ? 'pad' : 'keys';
  }

  // dodge: crouching under shots only works against the campaign enemies.
  function moveText(game, who, dodge) {
    if (who === 'both') {
      const dev = device(game);
      const one = keys(game, 'p1', false);
      const two = keys(game, 'p2', false);
      const keys2 = `J2 : ${two.move} pour avancer, ${two.jump} pour sauter${dodge ? `, ${two.down} pour se baisser` : ''}.`;
      if (dev === 'pad' && padCount() > 1) {
        return `Une manette chacun : stick pour avancer, A pour sauter.${dodge ? ' Tenez le bas pour vous baisser sous les tirs.' : ''}`;
      }
      if (dev === 'pad') return `J1 à la manette : stick, A pour sauter${dodge ? ', bas pour se baisser' : ''}.\n${keys2}`;
      if (dev === 'touch') return `J1 au tactile : ◀ ▶, SAUT${dodge ? ', ▼ pour se baisser' : ''}.\nJ2 au clavier (← → ↑${dodge ? ' ↓' : ''}) ou avec une deuxième manette.`;
      return `J1 : ${one.move} pour avancer, ${one.jump} pour sauter${dodge ? `, ${one.down} pour se baisser` : ''}.\n${keys2}`;
    }
    const dev = single(game, who);
    const k = keys(game, who, true);
    const run = dev === 'pad' ? PAD_MOVE : dev === 'touch' ? TOUCH_MOVE : `${k.move} pour avancer, ${k.jump} pour sauter.`;
    if (!dodge) return `${run} Sautez par-dessus les tirs adverses.`;
    const crouch = dev === 'pad' ? 'Tenez le bas' : dev === 'touch' ? 'Tenez ▼' : `Maintenez ${k.down}`;
    return `${run} ${crouch} pour vous baisser : la plupart des tirs passent au-dessus.`;
  }

  function attackText(game, who) {
    if (who === 'both') {
      const dev = device(game);
      const one = keys(game, 'p1', false);
      if (dev === 'pad' && padCount() > 1) return 'X pour tirer, B au corps à corps, Y pour le spécial. Stick droit pour viser en haut ou en bas.';
      const first = dev === 'pad' ? 'J1 : X tire, B frappe, Y spécial, stick droit pour viser.'
        : dev === 'touch' ? 'J1 : TIR, ⚔️ et ⚡SPÉ, coins de la croix pour viser.'
          : `J1 : ${one.fire} tire, ${one.melee} frappe, ${one.special} spécial, ${one.aimUp} et ${one.aimDown} visent en haut et en bas.`;
      return `${first} J2 : K, L et M, I et N pour viser.`;
    }
    const dev = single(game, who);
    if (dev === 'pad') return `X pour tirer, B au corps à corps, Y pour le spécial. ${PAD_AIM}`;
    if (dev === 'touch') return `TIR pour tirer, ⚔️ au corps à corps, ⚡SPÉ pour le spécial. ${TOUCH_AIM}`;
    const k = keys(game, who, true);
    return `${k.fire} pour tirer, ${k.melee} au corps à corps, ${k.special} pour le spécial. Maintenez ${k.aimUp} pour viser en haut, ${k.aimDown} en bas : en marchant le tir part en diagonale.`;
  }

  // On a phone the controls bubbles point at the buttons, otherwise at the heroes.
  const buttons = (game, who, side, otherwise) =>
    (who === 'p1' && device(game) === 'touch' ? `.touch-cluster-${side}` : otherwise);

  /* ----- Campaign, coop and survival arena ----- */
  function mission(game) {
    const coop = game.players.length > 1;
    const who = coop ? 'both' : 'p1';
    const heroes = () => around(game, game.players, 46);
    const panel = () => onCanvas(game, game.hudLeft, game.hudTop, 260, 32);
    const cards = () => {
      const card = game.hudCards();
      return onCanvas(game, 12, card.y, game.players.length * (card.w + 10) - 10, card.h);
    };

    let goal;
    if (game.isArena) {
      goal = { title: 'Arène de survie', text: 'Repoussez 4 vagues d’ennemis. La dernière abattue, la victoire est à vous.' };
    } else {
      const foe = game.selectedLevel === 4 ? 'Abattez Kassandrum la Timp.'
        : game.selectedLevel === 6 ? 'Sautez de galère en galère, sans tomber à l’eau, et abattez le boss.'
          : 'Filez vers la droite et abattez le boss.';
      goal = {
        title: 'Votre mission',
        text: `${foe} ${coop ? 'Puis tous les survivants montent' : 'Puis montez'} à l’échelle de l’hélicoptère.`
      };
    }

    let life = 'Gardez le spécial pour les gros dangers.';
    if (coop) life = 'Si un frère est tombé, la prochaine cage ouverte ou le prochain drapeau touché le ramène.';
    else if (game.checkpoints.length) life = 'Vous repartez du dernier étendard levé.';

    return [
      { ...goal, at: panel },
      {
        title: coop ? 'Joueur 1 et joueur 2' : 'Bouger et esquiver',
        text: moveText(game, who, true),
        at: buttons(game, who, 'left', heroes)
      },
      {
        title: 'Frapper et libérer',
        text: `${attackText(game, who)}\nTirez sur les cages : une vie de plus et un nouveau héros.`,
        at: buttons(game, who, 'right', heroes)
      },
      { title: 'Un coup, une vie', text: `Chaque coup reçu coûte une vie. ${life}`, at: cards }
    ];
  }

  /* ----- Versus arenas ----- */
  function versus(game) {
    const match = game.versus;
    const humans = match.humans();
    const who = humans.length > 1 ? 'both' : humans[0];
    const players = match.fighters.filter(f => f.control !== 'ai');
    const heroes = () => around(game, players, 56);
    const width = () => game.canvas.width;
    const height = () => game.canvas.height;
    // The thing itself, or the edge arrow that points to it on a small screen.
    const spot = (point, box) => () => {
      const arrow = match.arrowPoint(width(), height(), point().x, point().y);
      if (arrow) return onCanvas(game, arrow.ax - 30, arrow.ay - 22, 60, 56);
      return inWorld(game, point().x + box[0], point().y + box[1], box[2], box[3]);
    };
    const offScreen = point => !!match.arrowPoint(width(), height(), point.x, point.y);
    const team = (players[0] || match.fighters[0]).team;
    const move = { title: who === 'both' ? 'Joueur 1 et joueur 2' : 'Vos commandes', text: moveText(game, who, false), at: buttons(game, who, 'left', heroes) };
    const attack = extra => ({
      title: 'Se battre',
      text: `${attackText(game, who)}\n${extra}`,
      at: buttons(game, who, 'right', heroes)
    });

    if (match.mode === 'zone') {
      const zone = () => ({ x: match.zone.x, y: match.zone.y - 35 });
      const where = offScreen(zone()) ? 'Suivez la flèche : la zone' : 'La zone';
      return [
        {
          title: 'Tenez la zone',
          text: `Votre équipe seule dedans : un point par seconde, premier à 50. ${where} change de place toutes les 20 s.`,
          at: spot(zone, [-66, -53, 132, 88])
        },
        move,
        attack('Un coup au corps à corps renvoie les tirs.'),
        {
          title: 'Bon à savoir',
          text: 'Les deux équipes dans la zone : personne ne marque. Tombé, vous revenez à votre base en 2 s.',
          at: () => {
            const panelW = Math.min(300, width() - 24);
            return onCanvas(game, (width() - panelW) / 2, match.top, panelW, 46);
          }
        }
      ];
    }

    const flag = side => () => ({ x: match.flags[side].x, y: match.flags[side].y - 20 });
    const theirs = flag(1 - team);
    return [
      {
        title: 'Prenez leur drapeau',
        text: `${offScreen(theirs()) ? 'Suivez la flèche et rapportez' : 'Rapportez'} le drapeau adverse à votre base, premier à 3. Le point ne compte que si le vôtre y est.`,
        at: spot(theirs, [-24, -26, 48, 50])
      },
      move,
      attack('Avec le drapeau sur le dos, pas de spécial.'),
      {
        title: 'Touché, lâché',
        text: 'Un porteur touché lâche le drapeau. Touchez le vôtre à terre pour le renvoyer, sinon il rentre seul après 6 s.',
        at: spot(flag(team), [-24, -26, 48, 50])
      }
    ];
  }

  /* ----- Overview: title button, and the pause menu outside a game ----- */
  function overview(game, replay) {
    const dev = device(game);
    const pause = dev === 'pad' ? 'Start' : dev === 'touch' ? 'Le bouton ⏸️' : 'Échap';
    return [
      {
        title: 'La campagne',
        text: 'Seul ou à deux : abattez le boss puis fuyez en hélicoptère. Les frères libérés des cages vous donnent des vies.',
        at: '#btn-start-1p'
      },
      {
        title: 'Les arènes versus',
        text: 'Tenez la zone ou prenez le drapeau, contre l’IA ou entre amis sur le même écran.',
        at: '#btn-versus'
      },
      {
        title: 'La pause',
        text: `${pause} : commandes, difficulté et sons. ${replay ? 'L’aide à l’écran reviendra à votre prochaine partie.' : 'Chaque mode a son aide à la première partie.'}`,
        at: '.sj-fab'
      }
    ];
  }

  // Key under which the first bubbles are remembered.
  function kind(game) {
    if (game.state === 'versus') return game.versus.mode;
    if (game.isArena) return 'survival';
    return game.players.length > 1 ? 'coop' : 'campaign';
  }

  function steps(game) {
    if (game.state === 'playing') return mission(game);
    if (game.state === 'versus' && !game.versus.over) return versus(game);
    return overview(game, false);
  }

  window.FraterGuide = { steps, overview, kind };
})();
