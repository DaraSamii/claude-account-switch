// Pure logic, kept apart from vscode so test.js can run it with plain node.
const path = require('path');
const { expand } = require('./accounts');

const HOUR_MS = 60 * 60 * 1000;

/** Inputs: account, home. Outputs: path of the state file where Claude Code saves the account's usage. */
function stateFile(account, home) {
  const dir = expand(account.configDir, home);
  // The default account keeps this file next to its folder, not in it.
  return path.join(dir === expand('', home) ? home : dir, '.claude.json');
}

/** Inputs: parsed state file (or null), time in ms. Outputs: { key, reason, known }, lowest key is best; null if not signed in. */
function rank(state, now) {
  if (!state?.oauthAccount) return null;
  const cache = state.cachedUsageUtilization;
  const limits = [cache?.utilization?.five_hour, cache?.utilization?.seven_day]
    .filter(l => l?.utilization != null)
    .map(l => {
      const reset = Date.parse(l.resets_at) || Infinity;
      // A limit that reset after the numbers were saved is empty again.
      return { used: reset <= now ? 0 : l.utilization, reset };
    });
  if (!limits.length || now - (cache.fetchedAtMs || 0) > HOUR_MS) return { key: [2], reason: 'usage not known', known: false };

  const left = 100 - Math.max(...limits.map(l => l.used));
  const reason = `${Math.round(left)}% left`;
  // Full: the account that has quota again first.
  if (left <= 0) return { key: [3, Math.max(...limits.filter(l => l.used >= 100).map(l => l.reset))], reason, known: true };
  // Room for a session: the week that resets first, because its unused quota is lost first.
  const week = Date.parse(cache.utilization.seven_day?.resets_at);
  if (left >= 20) return { key: [0, week > now ? week : Infinity, -left], reason, known: true };
  // Almost full: the account with the most quota left.
  return { key: [1, -left], reason, known: true };
}

function compare(a, b) {
  const i = a.findIndex((v, k) => v !== b[k]);
  return i < 0 ? 0 : a[i] < b[i] ? -1 : 1;
}

/** Inputs: state files in the order of the accounts, time in ms. Outputs: { index, reason, known } of the best account, or null. */
function best(states, now) {
  return states
    .map((state, index) => ({ index, ...rank(state, now) }))
    .filter(r => r.key)
    .sort((a, b) => compare(a.key, b.key))[0] || null;
}

module.exports = { stateFile, best };
