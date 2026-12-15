import test from 'node:test';
import assert from 'node:assert/strict';
import stats from '../assets/live-stats.js';
import recaps from '../assets/quarter-recaps.js';
const {normalizeSummary} = stats;
const {buildQuarterRecaps} = recaps;

const game = () => ({
  header: {competitions: [{
    id: '401873123', status: {period: 3, displayClock: '8:00', type: {name: 'STATUS_IN_PROGRESS'}},
    competitors: [
      {team: {abbreviation: 'PIT'}, score: '9', linescores: [{displayValue: '3'}, {displayValue: '3'}, {displayValue: '3'}]},
      {team: {abbreviation: 'JAX'}, score: '17', linescores: [{displayValue: '3'}, {displayValue: '14'}, {displayValue: '0'}]}
    ]
  }]},
  drives: {previous: [
    {team: {abbreviation: 'JAX'}, plays: [
      {id: '401873123100', sequenceNumber: '100', period: {number: 1}, text: 'JAX turnover', type: {text: 'Fumble Recovery (Opponent)'}, isTurnover: true},
      {id: '401873123200', sequenceNumber: '200', period: {number: 1}, text: 'JAX long completion', type: {text: 'Pass Reception'}, statYardage: 25},
      {id: '401873123400', sequenceNumber: '400', period: {number: 2}, text: 'JAX rushing score', type: {text: 'Rushing Touchdown'}, scoringPlay: true, statYardage: 8}
    ]},
    {team: {abbreviation: 'PIT'}, plays: [
      {id: '401873123300', sequenceNumber: '300', period: {number: 1}, text: 'PIT long completion', type: {text: 'Pass Reception'}, statYardage: 22},
      {id: '401873123500', sequenceNumber: '500', period: {number: 3}, text: 'PIT kick', type: {text: 'Field Goal Good'}, scoringPlay: true}
    ]}
  ]},
  boxscore: {players: []}
});

test('recaps only completed quarters using quarter points and play evidence', () => {
  const snapshot = normalizeSummary(game());
  const result = buildQuarterRecaps(snapshot);
  assert.equal(result.length, 2);
  assert.deepEqual([result[0].pitPoints, result[0].jaxPoints], [3, 3]);
  assert.match(result[0].pitFacts, /1 turnover on a JAX drive/);
  assert.match(result[0].pitFacts, /1 offensive gain of 20\+ yards/);
  assert.match(result[0].jaxFacts, /1 completion of 20\+ yards/);
  assert.match(result[0].pitRead, /both the pick and burst/);
  assert.deepEqual([result[1].pitPoints, result[1].jaxPoints], [3, 14]);
  assert.match(result[1].jaxFacts, /1 rushing touchdown/);
  assert.match(result[1].jaxRead, /Hecarim-style/);
});

test('halftime includes Q2; incomplete quarter scores cannot produce a recap', () => {
  const data = game();
  data.header.competitions[0].status = {period: 2, type: {name: 'STATUS_HALFTIME'}};
  assert.equal(buildQuarterRecaps(normalizeSummary(data)).length, 2);
  data.header.competitions[0].competitors[1].linescores[1].displayValue = 'unknown';
  assert.deepEqual(buildQuarterRecaps(normalizeSummary(data)).map(recap => recap.quarter), [1]);
});

test('end-of-period and final states reveal the newly completed quarter', () => {
  const data = game();
  data.header.competitions[0].status = {period: 3, type: {name: 'STATUS_END_PERIOD'}};
  assert.deepEqual(buildQuarterRecaps(normalizeSummary(data)).map(recap => recap.quarter), [1, 2, 3]);
  data.header.competitions[0].status = {period: 4, type: {name: 'STATUS_FINAL'}};
  data.header.competitions[0].competitors[0].linescores.push({displayValue: '7'});
  data.header.competitions[0].competitors[1].linescores.push({displayValue: '0'});
  assert.deepEqual(buildQuarterRecaps(normalizeSummary(data)).map(recap => recap.quarter), [1, 2, 3, 4]);
});

test('a structured end-period play completes the quarter during an unfamiliar feed status', () => {
  const data = game();
  data.header.competitions[0].status = {period: 0, type: {name: 'STATUS_BREAK'}};
  data.drives.previous[1].plays.push({id: '401873123600', sequenceNumber: '600', period: {number: 3}, text: 'END QUARTER 3', type: {text: 'End Period'}});
  const snapshot = normalizeSummary(data);
  assert.equal(snapshot.plays[0].endPeriod, true);
  assert.deepEqual(buildQuarterRecaps(snapshot).map(recap => recap.quarter), [1, 2, 3]);
});
