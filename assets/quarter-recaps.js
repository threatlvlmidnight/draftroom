// Deterministic recaps of completed periods; comp interpretations are labeled separately from NFL facts.
function buildQuarterRecaps(snapshot) {
  if (!snapshot?.game || !Array.isArray(snapshot.plays)) return [];
  const game = snapshot.game;
  const finishedByStatus = game.status === 'STATUS_FINAL' ? game.period :
    game.status === 'STATUS_HALFTIME' ? Math.max(2, game.period ?? 0) :
    game.status === 'STATUS_END_PERIOD' ? game.period : (game.period ?? 0) - 1;
  const finishedByPlay = Math.max(0, ...snapshot.plays.filter(play => play.endPeriod && Number.isInteger(play.period)).map(play => play.period));
  const finished = Math.max(finishedByStatus ?? 0, finishedByPlay);
  const recaps = [];
  const count = (value, singular, plural) => `${value} ${value === 1 ? singular : plural}`;
  for (let quarter = 1; quarter <= Math.min(finished, 5); quarter++) {
    const pitPoints = game.teams?.PIT?.quarters?.[quarter - 1];
    const jaxPoints = game.teams?.JAX?.quarters?.[quarter - 1];
    if (!Number.isInteger(pitPoints) || !Number.isInteger(jaxPoints)) continue;
    const plays = snapshot.plays.filter(play => play.period === quarter);
    if (!plays.length) {
      recaps.push({quarter, pitPoints, jaxPoints, pitFacts: 'Play details unavailable.', jaxFacts: 'Play details unavailable.',
        pitRead: 'Comp read pending play data.', jaxRead: 'Comp read pending play data.'});
      continue;
    }
    const pitPick = plays.filter(play => play.driveTeam === 'JAX' && play.turnover).length;
    const pitBurst = plays.filter(play => play.driveTeam === 'PIT' && ['pass', 'rush'].includes(play.kind) && play.yards >= 20).length;
    const jaxRange = plays.filter(play => play.driveTeam === 'JAX' && play.kind === 'pass' && play.yards >= 20).length;
    const jaxRushScores = plays.filter(play => play.driveTeam === 'JAX' && play.rushingTouchdown && play.scoring).length;
    const pitRead = pitPick && pitBurst ? 'Pittsburgh found both the pick and burst parts of its comp.' :
      pitPick ? 'The pick side of Pittsburgh’s comp surfaced; its burst condition stayed quiet.' :
      pitBurst ? 'Pittsburgh found the burst side of its comp.' :
      'Pittsburgh’s pick-and-burst conditions did not register in these plays.';
    const jaxRead = jaxRushScores && jaxRange ? 'Jacksonville paired ground finishes with the long-range part of its comp.' :
      jaxRushScores ? 'Rushing finishes gave Jacksonville a Hecarim-style path to points.' :
      jaxRange ? 'Long completions activated Jacksonville’s Caitlyn/Zoe range theme.' :
      'Jacksonville’s long-range theme did not register through a 20+ yard completion.';
    recaps.push({quarter, pitPoints, jaxPoints,
      pitFacts: `${count(pitPick, 'turnover on a JAX drive', 'turnovers on JAX drives')} · ${count(pitBurst, 'offensive gain of 20+ yards', 'offensive gains of 20+ yards')}`,
      jaxFacts: `${count(jaxRushScores, 'rushing touchdown', 'rushing touchdowns')} · ${count(jaxRange, 'completion of 20+ yards', 'completions of 20+ yards')}`,
      pitRead, jaxRead});
  }
  return recaps;
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const api = window.DraftroomLive;
  const list = document.getElementById('recaps-list');
  const status = document.getElementById('recaps-status');
  if (list && status) {
    let rendered = '';
    const set = (element, value) => { if (element.textContent !== value) element.textContent = value; };
    function render(state) {
      const recaps = buildQuarterRecaps(state.snapshot);
      const signature = JSON.stringify(recaps);
      if (signature !== rendered) {
        const cards = recaps.map(recap => {
          const card = document.createElement('article');
          card.className = 'quarter-card';
          const heading = document.createElement('h3');
          heading.textContent = `${recap.quarter > 4 ? 'OT' : `Q${recap.quarter}`} scoring · PIT ${recap.pitPoints} — JAX ${recap.jaxPoints}`;
          card.append(heading);
          for (const [team, title, facts, read] of [
            ['pit', 'PIT · Pick & burst', recap.pitFacts, recap.pitRead],
            ['jax', 'JAX · Artillery & siege', recap.jaxFacts, recap.jaxRead]
          ]) {
            const block = document.createElement('div');
            block.className = `quarter-team quarter-${team}`;
            const name = document.createElement('strong');
            name.textContent = title;
            const fact = document.createElement('p');
            fact.className = 'quarter-facts';
            fact.textContent = facts;
            const interpretation = document.createElement('p');
            interpretation.textContent = `Comp read: ${read}`;
            block.append(name, fact, interpretation);
            card.append(block);
          }
          return card;
        });
        list.replaceChildren(...cards);
        rendered = signature;
      }
      if (state.phase === 'stale') set(status, 'Updates delayed · Last known completed-quarter recaps');
      else if (state.phase === 'unavailable') set(status, 'Quarter data unavailable · Retrying automatically');
      else if (state.phase === 'connecting') set(status, 'Checking completed quarters…');
      else set(status, recaps.length ? 'Completed quarters · Rule-based comp reads' : 'Recaps appear after each quarter ends.');
    }
    if (!api) set(status, 'Quarter data unavailable');
    else { render(api.getState()); api.subscribe(render); }
  }
}

if (typeof module !== 'undefined' && module.exports) module.exports = {buildQuarterRecaps};
