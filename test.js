const assert = require('assert');
const { expand, activeIndex, selectAccount } = require('./accounts');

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
console.log('ok');
