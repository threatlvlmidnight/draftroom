// Present validated play descriptions as text, never as markup.
(() => {
  const api = window.DraftroomLive;
  const list = document.getElementById('play-list');
  const status = document.getElementById('plays-status');
  const more = document.getElementById('plays-more');
  if (!list || !status || !more) return;
  const RECENT_COUNT = 12;
  let expanded = false;
  let latest = null;
  let rendered = '';
  const set = (element, value) => { if (element.textContent !== value) element.textContent = value; };
  function render(state) {
    latest = state;
    const plays = state.snapshot?.plays ?? [];
    const visible = expanded ? plays : plays.slice(0, RECENT_COUNT);
    const signature = visible.map(play => `${play.id}:${play.description}`).join('|');
    if (signature !== rendered) {
      const rows = visible.map(play => {
        const row = document.createElement('li');
        row.className = 'play-item';
        if (play.scoring) row.classList.add('play-scoring');
        const meta = document.createElement('div');
        meta.className = 'play-meta';
        const period = play.period > 4 ? 'OT' : play.period ? `Q${play.period}` : 'Game';
        const label = document.createElement('span');
        label.textContent = `${period}${play.clock ? ` · ${play.clock}` : ''} · ${play.driveTeam} drive`;
        meta.append(label);
        if (play.scoring || play.turnover) {
          const flag = document.createElement('strong');
          flag.textContent = play.scoring ? 'Score' : 'Turnover';
          meta.append(flag);
        }
        const description = document.createElement('p');
        description.textContent = play.description;
        row.append(meta, description);
        return row;
      });
      list.replaceChildren(...rows);
      rendered = signature;
    }
    more.hidden = plays.length <= RECENT_COUNT;
    if (!more.hidden) set(more, expanded ? 'Show recent plays' : `Show all ${plays.length} plays`);
    if (state.phase === 'stale') set(status, `Updates delayed · ${plays.length} last known plays · Newest first`);
    else if (state.phase === 'unavailable') set(status, 'Play data unavailable · Retrying automatically');
    else if (state.phase === 'connecting') set(status, 'Checking for plays…');
    else set(status, plays.length ? `${plays.length} plays · Newest first · ESPN game data` : 'No plays yet · ESPN game data');
  }
  more.addEventListener('click', () => { expanded = !expanded; if (latest) render(latest); });
  if (!api) set(status, 'Play data unavailable');
  else { render(api.getState()); api.subscribe(render); }
})();
