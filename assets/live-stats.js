// Read-only adapter for this game's public, unofficial NFL box score.
// Keep external JSON out of HTML and treat a missing player line as unknown, not zero.
const SUMMARY_URL = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=401873123';
const EVENT_ID = '401873123';
const MAX_RESPONSE_BYTES = 2_000_000;
const LIVE_REFRESH_MS = 30_000;
const IDLE_REFRESH_MS = 300_000;
const RETRY_MS = 60_000;
const FEATURED = Object.freeze({
  'pit-warren': {team: 'PIT', id: '4569987', name: 'Jaylen Warren'},
  'pit-watt': {team: 'PIT', id: '3045282', name: 'T.J. Watt'},
  'pit-metcalf': {team: 'PIT', id: '4047650', name: 'DK Metcalf'},
  'pit-rudolph': {team: 'PIT', id: '3116407', name: 'Mason Rudolph'},
  'pit-washington': {team: 'PIT', id: '4430802', name: 'Darnell Washington'},
  'jax-walker': {team: 'JAX', id: '4426349', name: 'Travon Walker'},
  'jax-tuten': {team: 'JAX', id: '4882093', name: 'Bhayshul Tuten'},
  'jax-thomas': {team: 'JAX', id: '4432773', name: 'Brian Thomas Jr.'},
  'jax-lawrence': {team: 'JAX', id: '4360310', name: 'Trevor Lawrence'},
  'jax-meyers': {team: 'JAX', id: '3916433', name: 'Jakobi Meyers'}
});
const METRICS = Object.freeze({
  passing: new Set(['completions/passingAttempts', 'passingYards', 'passingTouchdowns', 'interceptions']),
  rushing: new Set(['rushingAttempts', 'rushingYards', 'rushingTouchdowns']),
  receiving: new Set(['receptions', 'receivingYards', 'receivingTouchdowns', 'receivingTargets']),
  defensive: new Set(['totalTackles', 'soloTackles', 'sacks', 'tacklesForLoss', 'passesDefended', 'QBHits', 'defensiveTouchdowns']),
  fumbles: new Set(['fumbles', 'fumblesLost', 'fumblesRecovered'])
});

function record(value) { return value && typeof value === 'object' && !Array.isArray(value) ? value : null; }
function array(value) { return Array.isArray(value) ? value : []; }
function number(value, max = 10_000) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^-?\d+(?:\.\d+)?$/.test(value))) return null;
  const result = Number(value);
  return Number.isFinite(result) && result >= -max && result <= max ? result : null;
}
function freezeSnapshot(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freezeSnapshot(child);
    Object.freeze(value);
  }
  return value;
}

function normalizeSummary(payload, fetchedAt = new Date().toISOString()) {
  const competition = record(array(record(payload)?.header?.competitions)[0]);
  if (!competition || String(competition.id) !== EVENT_ID) throw new Error('Unexpected game ID');
  const competitors = array(competition.competitors);
  if (competitors.length !== 2) throw new Error('Unexpected teams');
  const teams = {};
  for (const competitor of competitors) {
    const alias = record(competitor)?.team?.abbreviation;
    if (alias !== 'PIT' && alias !== 'JAX' || teams[alias]) throw new Error('Unexpected teams');
    teams[alias] = {score: number(competitor.score, 200), quarters: array(competitor.linescores).slice(0, 5).map(line => number(record(line)?.displayValue, 100))};
  }
  if (!teams.PIT || !teams.JAX) throw new Error('Unexpected teams');
  const status = record(competition.status);
  const statusName = record(status?.type)?.name;
  if (typeof statusName !== 'string' || !/^STATUS_[A-Z_]{3,35}$/.test(statusName)) throw new Error('Invalid game status');
  const featured = Object.fromEntries(Object.keys(FEATURED).map(key => [key, null]));
  const byIdentity = new Map(Object.entries(FEATURED).map(([key, player]) => [`${player.team}:${player.id}`, key]));
  for (const side of array(record(payload)?.boxscore?.players).slice(0, 2)) {
    const team = record(side)?.team?.abbreviation;
    if (team !== 'PIT' && team !== 'JAX') continue;
    for (const group of array(side.statistics).slice(0, 20)) {
      const category = record(group)?.name;
      if (!Object.hasOwn(METRICS, category)) continue;
      const keys = array(group.keys);
      for (const line of array(group.athletes).slice(0, 50)) {
        const id = record(line)?.athlete?.id;
        const key = byIdentity.get(`${team}:${id}`);
        if (!key) continue;
        const config = FEATURED[key];
        const player = featured[key] ||= {team, playerId: config.id, name: config.name, categories: {}};
        const values = array(line.stats);
        const metrics = {};
        for (let index = 0; index < Math.min(keys.length, values.length, 30); index++) {
          const metric = keys[index];
          if (!METRICS[category].has(metric)) continue;
          if (metric === 'completions/passingAttempts') {
            const parts = typeof values[index] === 'string' && /^(\d{1,3})\/(\d{1,3})$/.exec(values[index]);
            if (parts) { metrics.completions = Number(parts[1]); metrics.passingAttempts = Number(parts[2]); }
          } else {
            const parsed = number(values[index]);
            if (parsed !== null) metrics[metric] = parsed;
          }
        }
        if (Object.keys(metrics).length) player.categories[category] = metrics;
      }
    }
  }
  const plays = [];
  const seenPlays = new Set();
  const drives = record(record(payload)?.drives);
  const allDrives = [...(drives?.current ? [drives.current] : []), ...array(drives?.previous).slice(0, 60)];
  for (const drive of allDrives) {
    const driveTeam = record(drive)?.team?.abbreviation;
    if (driveTeam !== 'PIT' && driveTeam !== 'JAX') continue;
    for (const raw of array(drive.plays).slice(0, 80)) {
      const play = record(raw);
      const id = String(play?.id ?? '');
      if (!new RegExp(`^${EVENT_ID}\\d{1,8}$`).test(id) || seenPlays.has(id)) continue;
      const description = typeof play.text === 'string' ? play.text.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500) : '';
      if (!description) continue;
      const period = number(record(play.period)?.number, 10);
      const clock = record(play.clock)?.displayValue;
      const sequence = number(play.sequenceNumber, 1_000_000);
      const type = record(play.type)?.text;
      const kind = type === 'Rush' || type === 'Rushing Touchdown' ? 'rush' :
        type === 'Pass Reception' || type === 'Passing Touchdown' ? 'pass' : type === 'Sack' ? 'sack' : 'other';
      seenPlays.add(id);
      plays.push({id, driveTeam, period, clock: typeof clock === 'string' && /^\d{1,2}:\d{2}$/.test(clock) ? clock : null,
        description, kind, yards: number(play.statYardage, 150), endPeriod: type === 'End Period' || type === 'End of Half',
        rushingTouchdown: type === 'Rushing Touchdown',
        scoring: play.scoringPlay === true, turnover: play.isTurnover === true, sequence});
    }
  }
  plays.sort((a, b) => (b.sequence ?? 0) - (a.sequence ?? 0));
  return freezeSnapshot({
    source: 'espn-unofficial', eventId: EVENT_ID, fetchedAt,
    game: {
      status: statusName,
      period: number(status.period, 10),
      clock: typeof status.displayClock === 'string' && /^\d{1,2}:\d{2}$/.test(status.displayClock) ? status.displayClock : null,
      teams
    },
    featured,
    plays: plays.slice(0, 240)
  });
}

async function boundedJson(response) {
  if (!response.ok || !response.headers.get('content-type')?.toLowerCase().includes('application/json')) throw new Error('Feed unavailable');
  if (!response.body?.getReader) throw new Error('Streaming response unavailable');
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_RESPONSE_BYTES) throw new Error('Feed response too large');
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes));
}

async function fetchCurrentGame(fetcher = fetch, now = () => new Date()) {
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 10_000);
  try {
    const response = await fetcher(SUMMARY_URL, {
      method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store',
      redirect: 'error', referrerPolicy: 'no-referrer', signal: abort.signal
    });
    return normalizeSummary(await boundedJson(response), now().toISOString());
  } finally { clearTimeout(timeout); }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  let state = freezeSnapshot({phase: 'connecting', snapshot: null, checkedAt: null});
  const indicator = document.getElementById('live-feed-state');
  if (indicator) indicator.dataset.phase = 'connecting';
  let timer = null;
  let inFlight = false;
  const subscribers = new Set();
  function publish(phase, snapshot) {
    state = freezeSnapshot({phase, snapshot, checkedAt: new Date().toISOString()});
    if (indicator) indicator.dataset.phase = phase;
    for (const listener of subscribers) { try { listener(state); } catch { /* One consumer cannot stop polling. */ } }
  }
  function schedule(delay) { clearTimeout(timer); timer = setTimeout(refresh, delay); }
  async function refresh() {
    if (inFlight) return;
    if (document.hidden) { schedule(RETRY_MS); return; }
    inFlight = true;
    try {
      const snapshot = await fetchCurrentGame();
      publish('ready', snapshot);
      schedule(snapshot.game.status === 'STATUS_IN_PROGRESS' ? LIVE_REFRESH_MS : IDLE_REFRESH_MS);
    } catch {
      publish(state.snapshot ? 'stale' : 'unavailable', state.snapshot);
      schedule(RETRY_MS);
    } finally { inFlight = false; }
  }
  Object.defineProperty(window, 'DraftroomLive', {value: Object.freeze({
    getState: () => state,
    subscribe(listener) {
      if (typeof listener !== 'function') throw new TypeError('Listener must be a function');
      subscribers.add(listener);
      return () => subscribers.delete(listener);
    }
  }), writable: false, configurable: false});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(0); });
  window.addEventListener('online', () => schedule(0));
  schedule(0);
}

if (typeof module !== 'undefined' && module.exports) module.exports = {normalizeSummary, fetchCurrentGame};
