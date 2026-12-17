// Pure logic, kept apart from vscode so test.js can run it with plain node.
const path = require('path');

const VAR = 'CLAUDE_CONFIG_DIR';
const DEFAULT_DIR = '~/.claude';

/** Inputs: a folder path that may start with "~", the home folder. Outputs: absolute path. */
function expand(dir, home) {
  const d = dir || DEFAULT_DIR;
  return path.resolve(d === '~' || d.startsWith('~/') ? path.join(home, d.slice(1)) : d);
}

/** Inputs: env list from claudeCode.environmentVariables, accounts, home. Outputs: index of the active account, or -1. */
function activeIndex(envList, accounts, home) {
  const entry = (envList || []).find(e => e.name === VAR);
  const dir = expand(entry ? entry.value : '', home);
  return accounts.findIndex(a => expand(a.configDir, home) === dir);
}

/** Inputs: env list, chosen account, home. Outputs: new env list that selects the account; other variables kept. */
function selectAccount(envList, account, home) {
  const others = (envList || []).filter(e => e.name !== VAR);
  const dir = expand(account.configDir, home);
  // The default folder needs no variable, which keeps settings.json clean.
  return dir === expand(DEFAULT_DIR, home) ? others : [...others, { name: VAR, value: dir }];
}

module.exports = { expand, activeIndex, selectAccount };
