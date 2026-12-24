// Records of Frater Fortis, stored through the common menu (js/socle.js).
// Only finished games are counted: a quit or restarted mission leaves no trace.
(function () {
  'use strict';

  const LEVEL_NAMES = { facile: 'Facile', normal: 'Normal', difficile: 'Difficile' };
  const ARENA_ID = 5;
  const ARENA_WAVES = 4;

  const clock = (seconds) => {
    const total = Math.round(seconds);
    return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
  };

  // Called once at the end of a mission. Returns the names of the beaten records.
  function mission(game, won) {
    const level = game.selectedLevel;
    const diff = game.missionDifficulty;
    const beaten = [];

    if (game.rescuedCount) window.Salle.add('freed', game.rescuedCount);
    if (game.kills && window.Salle.best('kills_' + diff, game.kills)) beaten.push('ennemis en une mission');

    if (level === ARENA_ID) {
      const spawned = game.arenaWave - 1;
      const cleared = won ? ARENA_WAVES : Math.max(0, spawned - (game.enemies.some(e => !e.dead) ? 1 : 0));
      // More waves first; then the faster full clear, or more kills in a lost run.
      const score = cleared * 100000 + (won ? 99999 - Math.round(game.missionTime * 10) : game.kills);
      if (score > 0 && window.Salle.best('arena_' + diff, score)) {
        window.Salle.set('arena_text_' + diff, cleared + '/' + ARENA_WAVES + ' vagues' +
          (won ? ' en ' + clock(game.missionTime) : ', ' + game.kills + ' tués'));
        beaten.push('arène de survie');
      }
    } else if (won) {
      const time = Math.round(game.missionTime * 10) / 10;
      if (window.Salle.best('time_' + level + '_' + diff, time, 'min')) {
        window.Salle.set('duo_' + level + '_' + diff, game.twoPlayer);
        beaten.push('temps du niveau');
      }
    }
    return beaten;
  }

  // A finished versus match of humans against the AI only. result: 'win' | 'loss' | 'draw'.
  function versus(mode, diff, result, own, other) {
    const key = 'vs_' + mode + '_' + diff;
    if (result === 'draw') return [];
    window.Salle.add(key + (result === 'win' ? '_w' : '_l'));
    if (result === 'win' && window.Salle.best(key + '_margin', own - other)) {
      window.Salle.set(key + '_score', own + ':' + other);
      return ['plus large victoire'];
    }
    return [];
  }

  function rows() {
    const diff = window.Salle.difficulty();
    const name = LEVEL_NAMES[diff];
    const stat = (key) => window.Salle.stat(key, null);
    const time = (level) => {
      const value = stat('time_' + level + '_' + diff);
      if (value === null) return '-';
      return clock(value) + (stat('duo_' + level + '_' + diff) ? ' (à 2)' : '');
    };
    const versus_row = (mode) => {
      const key = 'vs_' + mode + '_' + diff;
      const wins = stat(key + '_w') || 0;
      const losses = stat(key + '_l') || 0;
      if (!wins && !losses) return '-';
      const score = stat(key + '_score');
      return wins + ' V, ' + losses + ' D' + (score ? ', mieux ' + score : '');
    };
    return [
      ['Temps I · II · III (' + name + ')', [0, 1, 2].map(time).join(' · ')],
      ['Temps IV · V (' + name + ')', [3, 4].map(time).join(' · ')],
      ['Temps VI · VII (' + name + ')', [6, 7].map(time).join(' · ')],
      ['Temps VIII · IX (' + name + ')', [8, 9].map(time).join(' · ')],
      ['Ennemis en 1 mission (' + name + ')', stat('kills_' + diff) || '-'],
      ['Frères libérés (total)', stat('freed') || '-'],
      ['Arène de survie (' + name + ')', stat('arena_text_' + diff) || '-'],
      ['Zone contre IA (' + name + ')', versus_row('zone')],
      ['Drapeau contre IA (' + name + ')', versus_row('flag')]
    ];
  }

  window.FraterRecords = { mission, versus, rows, clock };
})();
