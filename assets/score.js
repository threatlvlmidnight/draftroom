// Small read-only presentation of the validated game snapshot.
(() => {
  const api = window.DraftroomLive;
  const score = document.getElementById('live-score');
  if (!score) return;
  const pit = document.getElementById('pit-score');
  const jax = document.getElementById('jax-score');
  const status = document.getElementById('score-status');
  const detail = document.getElementById('score-detail');
  const lastPlayLabel = document.getElementById('last-play-label');
  const lastPlayDescription = document.getElementById('last-play-description');
  const set = (element, value) => { if (element.textContent !== value) element.textContent = value; };
  const time = value => new Date(value).toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'});
  function gameLabel(game, plays = []) {
    switch (game.status) {
      case 'STATUS_IN_PROGRESS': {
        const period = game.period > 4 ? 'OT' : game.period ? `Q${game.period}` : 'Live';
        return `Live · ${period}${game.clock ? ` ${game.clock}` : ''}`;
      }
      case 'STATUS_HALFTIME': return 'Halftime';
      case 'STATUS_END_PERIOD': return game.period ? `End Q${game.period}` : 'End of quarter';
      case 'STATUS_FINAL': return 'Final';
      case 'STATUS_SCHEDULED': return 'Scheduled';
      case 'STATUS_POSTPONED': return 'Postponed';
      case 'STATUS_CANCELED': return 'Canceled';
      default: return plays[0]?.endPeriod && plays[0].period ? `End Q${plays[0].period}` : 'Game update';
    }
  }
  function render(state) {
    const snapshot = state.snapshot;
    score.dataset.phase = state.phase;
    if (!snapshot) {
      set(pit, '–'); set(jax, '–');
      set(status, state.phase === 'unavailable' ? 'Score unavailable' : 'Checking score…');
      set(detail, state.phase === 'unavailable' ? 'ESPN game data · Retrying automatically' : 'ESPN game data');
      set(lastPlayLabel, 'Last play');
      set(lastPlayDescription, state.phase === 'unavailable' ? 'Last play unavailable · Retrying automatically' : 'Checking for last play…');
      return;
    }
    const game = snapshot.game;
    const hasScore = Number.isInteger(game.period) && game.period > 0 ||
      ['STATUS_IN_PROGRESS', 'STATUS_HALFTIME', 'STATUS_FINAL'].includes(game.status) ||
      snapshot.plays[0]?.endPeriod;
    const value = team => hasScore && Number.isInteger(game.teams[team].score) ? String(game.teams[team].score) : '–';
    set(pit, value('PIT')); set(jax, value('JAX'));
    set(status, state.phase === 'stale' ? `Last known · ${gameLabel(game, snapshot.plays)}` : gameLabel(game, snapshot.plays));
    set(detail, `ESPN game data · ${state.phase === 'stale' ? 'Last updated' : 'Updated'} ${time(snapshot.fetchedAt)}`);
    const play = snapshot.plays[0];
    if (play) {
      const period = play.period > 4 ? 'OT' : play.period ? `Q${play.period}` : 'Game';
      set(lastPlayLabel, `${state.phase === 'stale' ? 'Last known play' : 'Last play'} · ${period}${play.clock ? ` ${play.clock}` : ''} · ${play.driveTeam} drive`);
      set(lastPlayDescription, play.description);
    } else {
      set(lastPlayLabel, 'Last play');
      set(lastPlayDescription, 'No plays yet.');
    }
  }
  if (!api) {
    render({phase: 'unavailable', snapshot: null});
    return;
  }
  render(api.getState());
  api.subscribe(render);
})();
