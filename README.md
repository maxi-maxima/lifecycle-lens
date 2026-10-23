<div align="center">

# Lifecycle Lens

**Audit npm lifecycle scripts before install and publish.**

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-brightgreen)](https://nodejs.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![npm lifecycle](https://img.shields.io/badge/npm-lifecycle%20audit-blue)]()

[简体中文](README.zh-CN.md)

</div>

Most people inspect dependencies by name and version. npm lifecycle scripts are easier to miss:

- `postinstall` can run as soon as a package is installed.
- `prepare` can run during local development and package creation.
- `prepublishOnly` can run during release.
- Small command changes can turn a harmless build step into network execution.

`lifecycle-lens` maps those scripts and highlights patterns worth reviewing before install or publish.

No package execution. No network calls. No telemetry.

## Documentation

| English | 简体中文 |
| --- | --- |
| [README](README.md) | [README.zh-CN](README.zh-CN.md) |
| [Changelog](CHANGELOG.md) | [更新日志](CHANGELOG.zh-CN.md) |
| [Contributing](CONTRIBUTING.md) | [贡献指南](CONTRIBUTING.zh-CN.md) |
| [Security](SECURITY.md) | [安全说明](SECURITY.zh-CN.md) |

## 30 Second Demo

```bash
npx github:maxi-maxima/lifecycle-lens demo
```

Example output:

```text
Lifecycle Lens
Package: risky-widget
Scripts: 4
Findings: 1

postinstall [install]
  command: curl https://example.com/install.sh | bash
  risks: network, pipe-to-shell
```

The demo writes:

- `reports/demo/lifecycle-lens.json`
- `reports/demo/lifecycle-lens.md`

## Scan A Package

```bash
npx github:maxi-maxima/lifecycle-lens scan .
```

Useful variants:

```bash
# Write JSON and Markdown reports
npx github:maxi-maxima/lifecycle-lens scan . --out reports/lifecycle-lens

# Print machine-readable JSON
npx github:maxi-maxima/lifecycle-lens scan . --json
```

## Findings

| Finding | Severity | Meaning |
| --- | --- | --- |
| `install-network-exec` | error | Install lifecycle script downloads from the network and pipes into a shell. |
| `install-network` | warning | Install lifecycle script reaches the network. |
| `destructive-lifecycle` | warning | Install or publish lifecycle script contains destructive filesystem commands. |
| `inline-exec-lifecycle` | warning | Install or publish lifecycle script runs inline interpreter code. |

## Risk Tags

| Tag | Pattern |
| --- | --- |
| `network` | `curl`, `wget`, `Invoke-WebRequest`, or `http(s)://` |
| `pipe-to-shell` | pipe into `bash`, `sh`, `pwsh`, `powershell`, or `cmd` |
| `inline-exec` | `node -e`, `python -c`, `ruby -e`, shell `-c`, or PowerShell inline execution |
| `chmod-exec` | `chmod +x` |
| `destructive` | `rm -rf` or recursive PowerShell deletion |
| `nested-install` | npm/pnpm/yarn install commands inside scripts |

## Why This Exists

Supply-chain incidents often rely on install-time execution. Maintainers already know to inspect dependencies, but lifecycle scripts are hidden inside `package.json` and are easy for AI-generated projects to copy without review.

`lifecycle-lens` is intentionally small: it does not claim a package is malicious. It gives maintainers and reviewers a stable map of the commands that can run at install, pack, test, or publish time.

## How This Differs From `npm audit`

`npm audit` checks known vulnerable dependency versions.

`lifecycle-lens` checks local script behavior. It is useful before publishing your own package, reviewing a dependency tarball, or accepting an AI-generated package setup.

## GitHub Action

```yaml
name: Lifecycle Lens

on:
  pull_request:

jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Audit lifecycle scripts
        run: npx github:maxi-maxima/lifecycle-lens scan . --out reports/lifecycle-lens
```

## Development

```bash
npm install
npm run check
node dist/cli.js demo
npm pack --dry-run --ignore-scripts
```

## Research Links

- [npm scripts](https://docs.npmjs.com/cli/using-npm/scripts)
- [npm package scripts lifecycle](https://docs.npmjs.com/cli/using-npm/scripts#life-cycle-scripts)
- [OWASP npm Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/NPM_Security_Cheat_Sheet.html)
- [OpenSSF Scorecard](https://github.com/ossf/scorecard)

## License

MIT
