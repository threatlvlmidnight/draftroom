import test from 'node:test';
import assert from 'node:assert/strict';
import liveStats from '../assets/live-stats.js';
const {fetchCurrentGame, normalizeSummary} = liveStats;

const fixture = () => ({
  header: {competitions: [{
    id: '401873123', status: {period: 2, displayClock: '12:01', type: {name: 'STATUS_IN_PROGRESS'}},
    competitors: [
      {team: {abbreviation: 'PIT'}, score: '6'},
      {team: {abbreviation: 'JAX'}, score: '3'}
    ]
  }]},
  boxscore: {players: [
    {team: {abbreviation: 'PIT'}, statistics: [
      {name: 'passing', keys: ['completions/passingAttempts', 'passingYards', 'passingTouchdowns'], athletes: [
        {athlete: {id: '3116407', displayName: '<img src=x onerror=alert(1)>'}, stats: ['6/8', '110', '0']}
      ]},
      {name: 'defensive', keys: ['totalTackles', 'sacks'], athletes: [
        {athlete: {id: '3045282'}, stats: ['4', '1']}
      ]}
    ]},
    {team: {abbreviation: 'JAX'}, statistics: [
      {name: 'passing', keys: ['passingYards'], athletes: [
        {athlete: {id: '4360310'}, stats: ['19']}
      ]}
    ]}
  ]}
});

test('normalizes this game with stable featured IDs and numeric box stats', () => {
  const result = normalizeSummary(fixture(), '2026-12-15T01:00:00.000Z');
  assert.equal(result.game.status, 'STATUS_IN_PROGRESS');
  assert.equal(result.game.teams.PIT.score, 6);
  assert.deepEqual(result.featured['pit-rudolph'].categories.passing, {
    completions: 6, passingAttempts: 8, passingYards: 110, passingTouchdowns: 0
  });
  assert.equal(result.featured['pit-rudolph'].name, 'Mason Rudolph');
  assert.equal(result.featured['pit-watt'].categories.defensive.sacks, 1);
  assert.equal(result.featured['jax-lawrence'].categories.passing.passingYards, 19);
  assert.equal(result.featured['jax-walker'], null);
  assert.ok(Object.isFrozen(result.featured['pit-rudolph'].categories.passing));
});

test('rejects a substituted game or team before using stats', () => {
  const wrongGame = fixture(); wrongGame.header.competitions[0].id = '123';
  assert.throws(() => normalizeSummary(wrongGame), /Unexpected game ID/);
  const wrongTeam = fixture(); wrongTeam.header.competitions[0].competitors[1].team.abbreviation = 'NYG';
  assert.throws(() => normalizeSummary(wrongTeam), /Unexpected teams/);
});

test('ignores malformed metrics and never treats absent player lines as zero', () => {
  const data = fixture();
  data.boxscore.players[0].statistics[0].athletes[0].stats[1] = '<script>alert(1)</script>';
  const result = normalizeSummary(data);
  assert.equal(result.featured['pit-rudolph'].categories.passing.passingYards, undefined);
  assert.equal(result.featured['pit-warren'], null);
});

test('fetch uses only the fixed public GET without credentials', async () => {
  let request;
  const fetcher = async (url, options) => {
    request = {url, options};
    return new Response(JSON.stringify(fixture()), {headers: {'content-type': 'application/json'}});
  };
  const result = await fetchCurrentGame(fetcher, () => new Date('2026-12-15T01:00:00.000Z'));
  assert.match(request.url, /^https:\/\/site\.api\.espn\.com\//);
  assert.equal(request.options.method, 'GET');
  assert.equal(request.options.credentials, 'omit');
  assert.equal(request.options.redirect, 'error');
  assert.equal(result.fetchedAt, '2026-12-15T01:00:00.000Z');
});

test('rejects an oversized feed response', async () => {
  const fetcher = async () => new Response(' '.repeat(2_000_001), {headers: {'content-type': 'application/json'}});
  await assert.rejects(() => fetchCurrentGame(fetcher), /too large/);
});

test('normalizes recent plays in order and deduplicates the current drive', () => {
  const data = fixture();
  const early = {id: '401873123100', sequenceNumber: '100', period: {number: 1}, clock: {displayValue: '9:10'}, text: '  First\nplay  ', scoringPlay: true};
  const late = {id: '401873123200', sequenceNumber: '200', period: {number: 1}, clock: {displayValue: '8:55'}, text: 'Next play', isTurnover: true};
  data.drives = {previous: [{team: {abbreviation: 'PIT'}, plays: [early, late]}], current: {team: {abbreviation: 'PIT'}, plays: [{...early, text: 'Updated first play'}, late]}};
  const result = normalizeSummary(data);
  assert.equal(result.plays.length, 2);
  assert.deepEqual(result.plays.map(play => play.id), ['401873123200', '401873123100']);
  assert.equal(result.plays[0].driveTeam, 'PIT');
  assert.equal(result.plays[0].turnover, true);
  assert.equal(result.plays[1].description, 'Updated first play');
  assert.equal(result.plays[1].scoring, true);
  assert.ok(Object.isFrozen(result.plays[0]));
});

test('ignores foreign and malformed play records and bounds descriptions', () => {
  const data = fixture();
  data.drives = {previous: [{team: {abbreviation: 'JAX'}, plays: [
    {id: '999100', text: 'Wrong game'},
    {id: '401873123101', text: '   '},
    {id: '401873123102', sequenceNumber: '102', text: '<img onerror=alert(1)>' + 'x'.repeat(600)}
  ]}]};
  const result = normalizeSummary(data);
  assert.equal(result.plays.length, 1);
  assert.equal(result.plays[0].description.length, 500);
  assert.equal(result.plays[0].driveTeam, 'JAX');
});
