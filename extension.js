const vscode = require('vscode');
const os = require('os');
const { activeIndex, selectAccount } = require('./accounts');

const HOME = os.homedir();
const SECTION = 'claudeCode';
const KEY = 'environmentVariables';

function accounts() {
  return vscode.workspace.getConfiguration('claudeAccountSwitch').get('accounts') || [];
}

// Claude Code's setting has "machine" scope, so only the user (Global) value counts.
function currentEnv() {
  return vscode.workspace.getConfiguration(SECTION).inspect(KEY)?.globalValue || [];
}

// The context key picks which icon button the Sessions title bar shows; "question" means no account matches.
function refresh() {
  const list = accounts();
  const i = activeIndex(currentEnv(), list, HOME);
  vscode.commands.executeCommand('setContext', 'claudeAccountSwitch.icon', i < 0 ? 'question' : (list[i].icon || 'account'));
}

async function switchAccount() {
  const list = accounts();
  const i = activeIndex(currentEnv(), list, HOME);
  let next;

  if (list.length === 2 && i >= 0) {
    next = list[1 - i];
  } else {
    const items = list.map((a, k) => ({
      label: `$(${a.icon || 'account'}) ${a.name}`, description: a.configDir, detail: k === i ? 'active' : undefined, account: a,
    }));
    items.push({ label: '$(gear) Edit accounts…', edit: true });
    const pick = await vscode.window.showQuickPick(items, { placeHolder: 'Claude account for new sessions' });
    if (!pick) return;
    if (pick.edit) return vscode.commands.executeCommand('workbench.action.openSettingsJson', { revealSetting: { key: 'claudeAccountSwitch.accounts' } });
    next = pick.account;
  }

  // No reload: Claude Code follows CLAUDE_CONFIG_DIR changes itself, and new sessions start with the new account.
  await vscode.workspace.getConfiguration(SECTION).update(KEY, selectAccount(currentEnv(), next, HOME), vscode.ConfigurationTarget.Global);
  vscode.window.showInformationMessage(`Claude account: ${next.name}. New sessions use it; open sessions keep their account.`);
}

function activate(context) {
  const iconCommands = context.extension.packageJSON.contributes.commands.map(c => c.command);
  context.subscriptions.push(
    ...iconCommands.map(id => vscode.commands.registerCommand(id, switchAccount)),
    vscode.workspace.onDidChangeConfiguration(e => {
      if (e.affectsConfiguration(`${SECTION}.${KEY}`) || e.affectsConfiguration('claudeAccountSwitch.accounts')) refresh();
    }),
  );
  refresh();
}

module.exports = { activate, deactivate() {} };
