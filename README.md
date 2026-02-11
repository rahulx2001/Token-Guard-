# Token Guard — AI Token Usage Monitor

Keep your AI coding assistant tokens in check, right from VS Code.

## Features

- **Status Bar Monitor** — Always-visible token percentage with color coding (green -> yellow -> orange -> red)
- **Smart Notifications** — Get warned at configurable thresholds (20%, 10%, 5%) — fires once per reset window, not spammy
- **Dashboard** — Beautiful webview panel with per-model usage bars, countdown timers, and account info
- **Quick Actions** — Change your plan or switch accounts with one click
- **Free** — All notifications use native VS Code notifications. Zero cost, no Chrome extensions needed.
- **Privacy-First** — Talks only to the local language server on your machine. No external API calls, no passwords stored.

## Supported Providers

| Provider | Status |
|----------|--------|
| Antigravity | Supported |
| Claude Code | Planned |
| Cursor | Planned |
| Copilot | Planned |

## How It Works

Token Guard detects the Antigravity language server running on your machine and reads quota data directly from it — the same approach used by [CodexBar](https://github.com/steipete/CodexBar).

1. **Process Detection** — Finds the `language_server_macos` process
2. **Port Discovery** — Probes listening ports via `lsof`  
3. **Quota Fetch** — Reads remaining token fractions via the Connect protocol
4. **Smart Display** — Shows the lowest remaining model percentage in the status bar

## Commands

| Command | Description |
|---------|-------------|
| `Token Guard: Refresh Usage` | Force-refresh token usage data |
| `Token Guard: Show Dashboard` | Open the detailed usage dashboard |
| `Token Guard: Open Settings` | Jump to Token Guard settings |

## Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `tokenGuard.refreshInterval` | `2m` | Refresh rate: 1m, 2m, 5m, or 15m |
| `tokenGuard.warningThresholds` | `[20, 10, 5]` | Warn when % drops below these |
| `tokenGuard.providers.antigravity` | `true` | Enable Antigravity provider |
| `tokenGuard.showInStatusBar` | `true` | Show usage in status bar |

## Installation

### From Source
```bash
git clone <this-repo>
cd token-guard-vscode
npm install
npm run compile
```

Then in VS Code: `Extensions` -> `...` -> `Install from VSIX` -> select the `.vsix` file.

### Package as VSIX
```bash
npx @vscode/vsce package --no-dependencies
```

## License

MIT
