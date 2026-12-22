const assert = require('assert');
const { expand, activeIndex, selectAccount } = require('./accounts');
const { stateFile, best } = require('./usage');

const H = '/home/u';
const other = { name: 'FOO', value: '1' };
const accounts = [
  { name: 'Work', configDir: '~/.claude' },
  { name: 'Personal', configDir: '~/.claude-personal' },
  { name: 'Lab', configDir: '/opt/lab-claude' },
];

assert.strictEqual(expand('', H), '/home/u/.claude');
assert.strictEqual(expand('~/.x/', H), '/home/u/.x');
assert.strictEqual(activeIndex([], accounts, H), 0);
assert.strictEqual(activeIndex([{ name: 'CLAUDE_CONFIG_DIR', value: '/home/u/.claude-personal' }], accounts, H), 1);
assert.strictEqual(activeIndex([{ name: 'CLAUDE_CONFIG_DIR', value: '/elsewhere' }], accounts, H), -1);

const env = selectAccount([other], accounts[2], H);
assert.deepStrictEqual(env, [other, { name: 'CLAUDE_CONFIG_DIR', value: '/opt/lab-claude' }]);
assert.strictEqual(activeIndex(env, accounts, H), 2);
assert.deepStrictEqual(selectAccount(env, accounts[0], H), [other]);

assert.strictEqual(stateFile(accounts[0], H), '/home/u/.claude.json');
assert.strictEqual(stateFile(accounts[1], H), '/home/u/.claude-personal/.claude.json');

const NOW = Date.parse('2026-01-10T12:00:00Z');
const state = (fiveHour, week, weekReset = '2026-01-15T00:00:00.123456+00:00', age = 0) => ({
  oauthAccount: {},
  cachedUsageUtilization: {
    fetchedAtMs: NOW - age,
    utilization: { five_hour: { utilization: fiveHour, resets_at: '2026-01-10T14:00:00Z' }, seven_day: { utilization: week, resets_at: weekReset } },
  },
});
const pick = (...states) => best(states, NOW)?.index;
assert.strictEqual(pick(state(10, 10), state(50, 50, '2026-01-11T00:00:00Z')), 1, 'the week that resets first');
assert.strictEqual(pick(state(85, 10, '2026-01-11T00:00:00Z'), state(10, 70)), 1, 'an account with room before one that is almost full');
assert.strictEqual(pick(state(95, 10), state(10, 85)), 1, 'the most quota left');
assert.strictEqual(pick(state(10, 100), state(100, 10)), 1, 'the full account that has quota again first');
assert.strictEqual(pick(state(95, 10), state(0, 100, '2026-01-09T00:00:00Z')), 1, 'a limit that reset is empty');
assert.strictEqual(pick(null, {}, state(100, 10)), 2, 'accounts that are not signed in do not count');
assert.strictEqual(pick(null, {}), undefined);
assert.strictEqual(best([state(0, 0, undefined, 2 * 60 * 60 * 1000), state(100, 10)], NOW).known, false, 'old numbers are not known');
console.log('ok');
