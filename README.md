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

2. **Install the extension.** Build the `.vsix` (see "Build from source" below), then:
   ```sh
   code --install-extension claude-account-switch-0.2.0.vsix
   ```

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
- With two accounts, a click switches to the other one. With three or more, a click opens a list.
- The same switch is in the Command Palette as **Claude: Switch Account**.
- A question-mark icon means the current `CLAUDE_CONFIG_DIR` matches none of your accounts.

## Icons

Pick one per account:
`account`, `person`, `home`, `mortar-board`, `briefcase`, `organization`, `beaker`, `rocket`, `star-full`, `heart`, `globe`, `key`, `flame`, `zap`, `coffee`, `book`, `tools`.

They are [VS Code codicons](https://microsoft.github.io/vscode-codicons/dist/codicon.html). VS Code only lets an extension show title-bar icons that it declares in advance, so the list is fixed.

## Build from source

```sh
npx @vscode/vsce package
node test.js    # checks the account-matching logic
```

## Limits

- The setting is global, so the switch affects every VS Code window. Claude Code reads the setting when it starts a session, so sessions that are already open should keep their account (read from the Claude Code extension's code, not observed).
- Written on Linux against Claude Code extension 2.1.351. The account switch has not yet been tried by hand; `node test.js` checks only the account-matching logic. Not tried on macOS or Windows.
- The button relies on the Sessions view id (`claudeVSCodeSessionsList`) in the Claude Code extension. If a future version renames that view, the button disappears; the Command Palette entry still works.
- Not affiliated with or endorsed by Anthropic.

## License

MIT
