const vscode = require('vscode');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { activeIndex, selectAccount } = require('./accounts');
const { stateFile, best } = require('./usage');

const HOME = os.homedir();
const SECTION = 'claudeCode';
const KEY = 'environmentVariables';
const AUTO_COMMAND = 'claudeAccountSwitch.selectAutomatically';
const AUTO_INTERVAL_MS = 5 * 60 * 1000;

function accounts() {
  return vscode.workspace.getConfiguration('claudeAccountSwitch').get('accounts') || [];
}

// Claude Code's setting has "machine" scope, so only the user (Global) value counts.
function currentEnv() {
  return vscode.workspace.getConfiguration(SECTION).inspect(KEY)?.globalValue || [];
}

// A setting, not extension state: all windows must see at once that Auto is on or off.
function isAuto() {
  return vscode.workspace.getConfiguration('claudeAccountSwitch').get('auto') === true;
}

async function setAuto(on) {
  if (on !== isAuto()) await vscode.workspace.getConfiguration('claudeAccountSwitch').update('auto', on || undefined, vscode.ConfigurationTarget.Global);
}

// No reload: Claude Code follows CLAUDE_CONFIG_DIR changes itself, and new sessions start with the new account.
function useAccount(account) {
  return vscode.workspace.getConfiguration(SECTION).update(KEY, selectAccount(currentEnv(), account, HOME), vscode.ConfigurationTarget.Global);
}

function readState(account) {
  try {
    return JSON.parse(fs.readFileSync(stateFile(account, HOME), 'utf8'));
  } catch {
    return null; // no file: this account is not signed in
  }
}

// If the saved usage is old, `claude -p /usage` gets new numbers and saves them. It sends no prompt to a model.
async function freshState(account) {
  const state = readState(account);
  if (!state?.oauthAccount || Date.now() - (state.cachedUsageUtilization?.fetchedAtMs || 0) < AUTO_INTERVAL_MS) return state;
  const env = { ...process.env, PATH: path.join(HOME, '.local/bin') + path.delimiter + process.env.PATH };
  // These variables select a different account or login.
  for (const name of ['CLAUDE_CONFIG_DIR', 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'CLAUDE_CODE_OAUTH_TOKEN']) delete env[name];
  for (const { name, value } of selectAccount([], account, HOME)) env[name] = value;
  await new Promise(resolve => {
    const child = execFile('claude', ['-p', '/usage', '--no-session-persistence', '--settings', '{"disableAllHooks": true}'],
      { cwd: HOME, env, timeout: 15000 }, resolve); // on an error, the saved numbers stay in use
    child.stdin?.end();
  });
  return readState(account);
}

let checking = false;
let lastCheck = 0;

// Without a click, only the window in use does the check, and only one check at a time.
async function updateAuto(clicked) {
  if (!isAuto() || (!clicked && (checking || !vscode.window.state.focused))) return;
  checking = true;
  lastCheck = Date.now();
  try {
    const list = accounts();
    const choice = best(await Promise.all(list.map(freshState)), Date.now());
    if (!choice?.known) throw new Error(choice ? 'The usage is not known.' : 'No account is signed in.');
    // The user selected an account during the check, or went to a different window and can select one there.
    if (!isAuto() || (!clicked && !vscode.window.state.focused)) return;
    const account = list[choice.index];
    if (activeIndex(currentEnv(), list, HOME) !== choice.index) await useAccount(account);
    if (clicked) vscode.window.showInformationMessage(`Claude account: Auto, now ${account.name} (${choice.reason}). New sessions use it; open sessions keep their account.`);
  } catch (error) {
    if (clicked) vscode.window.showWarningMessage(`Claude account: Auto could not select an account, so it did not change. ${error.message}`);
    else console.error('Claude Account Switch:', error);
  } finally {
    checking = false;
  }
}

async function startAuto() {
  await setAuto(true);
  await updateAuto(true);
}

// The context key picks which icon button the Sessions title bar shows; "zap" means Auto, "question" means no account matches.
function refresh() {
  const list = accounts();
  const i = activeIndex(currentEnv(), list, HOME);
  vscode.commands.executeCommand('setContext', 'claudeAccountSwitch.icon', isAuto() ? 'zap' : i < 0 ? 'question' : (list[i].icon || 'account'));
}

async function switchAccount() {
  const list = accounts();
  const i = activeIndex(currentEnv(), list, HOME);
  let next;

  // Two accounts: a click cycles first account, second account, Auto.
  if (list.length === 2 && (i >= 0 || isAuto())) {
    if (isAuto()) next = list[0];
    else if (i === 0) next = list[1];
    else return startAuto();
  } else {
    const items = list.map((a, k) => ({
      label: `$(${a.icon || 'account'}) ${a.name}`, description: a.configDir, detail: k === i ? 'active' : undefined, account: a,
    }));
    items.unshift({ label: '$(zap) Auto', description: 'the best account for each new session', detail: isAuto() ? 'on' : undefined, auto: true });
    items.push({ label: '$(gear) Edit accounts…', edit: true });
    const pick = await vscode.window.showQuickPick(items, { placeHolder: 'Claude account for new sessions' });
    if (!pick) return;
    if (pick.edit) return vscode.commands.executeCommand('workbench.action.openSettingsJson', { revealSetting: { key: 'claudeAccountSwitch.accounts' } });
    if (pick.auto) return startAuto();
    next = pick.account;
  }

  await setAuto(false);
  await useAccount(next);
  vscode.window.showInformationMessage(`Claude account: ${next.name}. New sessions use it; open sessions keep their account.`);
}

function activate(context) {
  const timer = setInterval(() => updateAuto(), AUTO_INTERVAL_MS);
  const iconCommands = context.extension.packageJSON.contributes.commands.map(c => c.command).filter(id => id !== AUTO_COMMAND);
  context.subscriptions.push(
    ...iconCommands.map(id => vscode.commands.registerCommand(id, switchAccount)),
    vscode.commands.registerCommand(AUTO_COMMAND, startAuto),
    vscode.workspace.onDidChangeConfiguration(e => {
      if (e.affectsConfiguration(`${SECTION}.${KEY}`) || e.affectsConfiguration('claudeAccountSwitch')) refresh();
    }),
    // Not at each focus change: if the usage refresh fails, each check starts claude again.
    vscode.window.onDidChangeWindowState(() => { if (Date.now() - lastCheck >= AUTO_INTERVAL_MS) updateAuto(); }),
    { dispose: () => clearInterval(timer) },
  );
  refresh();
  updateAuto();
}

module.exports = { activate, deactivate() {} };
