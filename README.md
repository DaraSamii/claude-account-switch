# Claude Account Switch

A small VS Code extension that adds an account button to the **Claude Code: Sessions** view. Click it to switch which Claude account new sessions use, without reloading VS Code.

It works alongside the official Claude Code extension (`anthropic.claude-code`) and does not change it.

## How it works

The `claude` CLI keeps each account's login in a config folder, chosen by the `CLAUDE_CONFIG_DIR` environment variable (`~/.claude` by default). The Claude Code extension passes the variables in its `claudeCode.environmentVariables` setting to every session it starts. This extension only edits that setting in your user settings.

## Setup

1. **Log in once per account in the terminal**, each with its own folder:
   ```sh
   claude                                         # first account, uses ~/.claude
   CLAUDE_CONFIG_DIR=~/.claude-personal claude    # second account
   ```
   Optional shell alias: `alias claude-personal='CLAUDE_CONFIG_DIR=$HOME/.claude-personal claude'`

2. **Build and install the extension.** You need `git`, Node.js and the `code` command:
   ```sh
   git clone https://github.com/DaraSamii/claude-account-switch
   cd claude-account-switch
   npx @vscode/vsce package -o claude-account-switch.vsix
   code --install-extension claude-account-switch.vsix
   ```
   This also installs the Claude Code extension if you do not have it.

3. **List your accounts** in your user `settings.json` (Ctrl+Shift+P → "Preferences: Open User Settings (JSON)"):
   ```json
   "claudeAccountSwitch.accounts": [
     { "name": "Work",     "configDir": "~/.claude",          "icon": "briefcase" },
     { "name": "Personal", "configDir": "~/.claude-personal", "icon": "home" },
     { "name": "Lab",      "configDir": "~/.claude-lab",      "icon": "beaker" }
   ]
   ```

## Use

- The button sits at the top right of the **Claude Code: Sessions** view and shows the icon of the active account.
- With two accounts, a click cycles through the first account, the second account and Auto. With three or more, a click opens a list.
- The same switch is in the Command Palette as **Claude: Switch Account**.
- **Claude: Select Account Automatically** in the Command Palette turns on Auto (see below).
- A question-mark icon means the current `CLAUDE_CONFIG_DIR` matches none of your accounts.

## Auto

With Auto on, new sessions use the best account, and the button shows the `zap` icon. The list also has an **Auto** item. Select an account to turn Auto off; with two accounts, a click on the button in Auto selects the first account.

Auto reads the 5-hour and weekly usage that Claude Code saves for each account. If the numbers are more than 5 minutes old, it runs `claude -p /usage` for that account, which sends no prompt to a model. It selects in this order:

1. An account with 20% or more left in both limits. If there is more than one, the account whose week resets first, because its unused quota is lost first.
2. The account with the most quota left.
3. If all accounts are full, the account that has quota again first.

The check runs at startup, every 5 minutes, and when you go to the window if the last check is more than 5 minutes old. If the usage is not known, the account does not change.

## Icons

Pick one per account:
`account`, `person`, `home`, `mortar-board`, `briefcase`, `organization`, `beaker`, `rocket`, `star-full`, `heart`, `globe`, `key`, `flame`, `zap`, `coffee`, `book`, `tools`.

They are [VS Code codicons](https://microsoft.github.io/vscode-codicons/dist/codicon.html). VS Code only lets an extension show title-bar icons that it declares in advance, so the list is fixed.

## Test

```sh
node test.js    # checks the account-matching and Auto logic
```

## Limits

- The setting is global, so the switch affects every VS Code window. Claude Code reads the setting when it starts a session, so sessions that are already open should keep their account (read from the Claude Code extension's code, not observed).
- Written on Linux against Claude Code extension 2.1.351. The account switch has not yet been tried by hand; `node test.js` checks only the account-matching and Auto logic. Not tried on macOS or Windows.
- The button relies on the Sessions view id (`claudeVSCodeSessionsList`) in the Claude Code extension. If a future version renames that view, the button disappears; the Command Palette entry still works.
- Auto needs the `claude` command in `PATH` or `~/.local/bin`. It reads `cachedUsageUtilization` in `.claude.json`, which is not a documented format and can change.
- Not affiliated with or endorsed by Anthropic.

## License

MIT
