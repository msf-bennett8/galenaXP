import {
  matchDaysLabel,
  fixtureStatusLabel,
  fixtureStatusVariant,
  scoreLabel,
  gdLabel,
  formLabel,
  formVariant,
  leagueStatusVariant,
  fixtureEditable,
  canRecordResult,
} from '../league-helpers';

describe('league-helpers: matchDaysLabel', () => {
  it('formats the default Mon/Wed/Fri/Sat/Sun', () => {
    expect(matchDaysLabel([1, 3, 5, 6, 7])).toBe('Mon/Wed/Fri/Sat/Sun');
  });
  it('dedupes + sorts', () => {
    expect(matchDaysLabel([5, 1, 5, 3])).toBe('Mon/Wed/Fri');
  });
  it('handles empty', () => {
    expect(matchDaysLabel([])).toBe('—');
  });
});

describe('league-helpers: fixture labels', () => {
  it('maps status labels', () => {
    expect(fixtureStatusLabel('scheduled')).toBe('Scheduled');
    expect(fixtureStatusLabel('played')).toBe('Played');
    expect(fixtureStatusLabel('postponed')).toBe('Postponed');
    expect(fixtureStatusLabel('cancelled')).toBe('Cancelled');
    expect(fixtureStatusLabel('weird')).toBe('weird');
  });

  it('maps status variants', () => {
    expect(fixtureStatusVariant('played')).toBe('success');
    expect(fixtureStatusVariant('scheduled')).toBe('default');
    expect(fixtureStatusVariant('postponed')).toBe('warning');
    expect(fixtureStatusVariant('cancelled')).toBe('muted');
  });

  it('scoreLabel only shows scores for played fixtures', () => {
    expect(scoreLabel({ status: 'played', homeScore: 2, awayScore: 1 })).toBe('2 – 1');
    expect(scoreLabel({ status: 'played', homeScore: 0, awayScore: 0 })).toBe('0 – 0');
    expect(scoreLabel({ status: 'scheduled', homeScore: 2, awayScore: 1 })).toBe('—');
    expect(scoreLabel({ status: 'played', homeScore: null, awayScore: null })).toBe('—');
  });

  it('gdLabel uses true minus for negatives and + for positives', () => {
    expect(gdLabel(3)).toBe('+3');
    expect(gdLabel(0)).toBe('0');
    expect(gdLabel(-2)).toBe('−2');
  });
});

describe('league-helpers: form', () => {
  it('joins and variants', () => {
    expect(formLabel(['W', 'D', 'L'])).toBe('WDL');
    expect(formLabel([])).toBe('—');
    expect(formVariant('W')).toBe('success');
    expect(formVariant('D')).toBe('muted');
    expect(formVariant('L')).toBe('danger');
  });
});

describe('league-helpers: league + fixture permissions', () => {
  it('leagueStatusVariant', () => {
    expect(leagueStatusVariant('active')).toBe('success');
    expect(leagueStatusVariant('draft')).toBe('warning');
    expect(leagueStatusVariant('completed')).toBe('muted');
    expect(leagueStatusVariant('archived')).toBe('muted');
  });

  it('fixtureEditable + canRecordResult only for scheduled/postponed', () => {
    expect(fixtureEditable('scheduled')).toBe(true);
    expect(fixtureEditable('postponed')).toBe(true);
    expect(fixtureEditable('played')).toBe(false);
    expect(fixtureEditable('cancelled')).toBe(false);
    expect(canRecordResult('scheduled')).toBe(true);
    expect(canRecordResult('postponed')).toBe(true);
    expect(canRecordResult('played')).toBe(false);
    expect(canRecordResult('cancelled')).toBe(false);
  });
});
