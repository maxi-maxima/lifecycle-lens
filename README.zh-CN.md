<div align="center">

# Lifecycle Lens

**在安装和发布前审计 npm lifecycle scripts。**

[English](README.md)

</div>

大多数人检查依赖时会看包名和版本。npm lifecycle scripts 更容易被忽略：

- `postinstall` 会在包安装时运行。
- `prepare` 会在本地开发和打包时运行。
- `prepublishOnly` 会在发布时运行。
- 很小的命令变化，就可能把普通构建步骤变成网络执行。

`lifecycle-lens` 会映射这些脚本，并标出安装或发布前值得审查的模式。

不执行包脚本。不联网。没有遥测。

## 文档

| English | 简体中文 |
| --- | --- |
| [README](README.md) | [README.zh-CN](README.zh-CN.md) |
| [Changelog](CHANGELOG.md) | [更新日志](CHANGELOG.zh-CN.md) |
| [Contributing](CONTRIBUTING.md) | [贡献指南](CONTRIBUTING.zh-CN.md) |
| [Security](SECURITY.md) | [安全说明](SECURITY.zh-CN.md) |

## 30 秒演示

```bash
npx github:maxi-maxima/lifecycle-lens demo
```

示例输出：

```text
Lifecycle Lens
Package: risky-widget
Scripts: 4
Findings: 1

postinstall [install]
  command: curl https://example.com/install.sh | bash
  risks: network, pipe-to-shell
```

演示会写入：

- `reports/demo/lifecycle-lens.json`
- `reports/demo/lifecycle-lens.md`

## 扫描包

```bash
npx github:maxi-maxima/lifecycle-lens scan .
```

常用变体：

```bash
# 写入 JSON 和 Markdown 报告
npx github:maxi-maxima/lifecycle-lens scan . --out reports/lifecycle-lens

# 输出机器可读 JSON
npx github:maxi-maxima/lifecycle-lens scan . --json
```

## 发现项

| 发现项 | 严重度 | 含义 |
| --- | --- | --- |
| `install-network-exec` | error | 安装阶段脚本从网络下载内容并管道给 shell 执行。 |
| `install-network` | warning | 安装阶段脚本访问网络。 |
| `destructive-lifecycle` | warning | 安装或发布阶段脚本包含破坏性文件系统命令。 |
| `inline-exec-lifecycle` | warning | 安装或发布阶段脚本执行内联解释器代码。 |

## 风险标签

| 标签 | 模式 |
| --- | --- |
| `network` | `curl`、`wget`、`Invoke-WebRequest` 或 `http(s)://` |
| `pipe-to-shell` | 管道到 `bash`、`sh`、`pwsh`、`powershell` 或 `cmd` |
| `inline-exec` | `node -e`、`python -c`、`ruby -e`、shell `-c` 或 PowerShell 内联执行 |
| `chmod-exec` | `chmod +x` |
| `destructive` | `rm -rf` 或 PowerShell 递归删除 |
| `nested-install` | 脚本中再次调用 npm/pnpm/yarn install |

## 为什么做这个

供应链事件经常依赖安装阶段执行。维护者已经知道要检查依赖，但 lifecycle scripts 藏在 `package.json` 里，AI 生成项目也很容易不经审查地复制这些脚本。

`lifecycle-lens` 故意保持小而明确：它不判断一个包是否恶意，只给维护者和评审者一张稳定地图，展示 install、pack、test、publish 阶段可能运行的命令。

## 与 `npm audit` 的区别

`npm audit` 检查已知有漏洞的依赖版本。

`lifecycle-lens` 检查本地脚本行为。它适合在发布自己的包、审查依赖 tarball、接受 AI 生成 package 配置之前使用。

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

## 开发

```bash
npm install
npm run check
node dist/cli.js demo
npm pack --dry-run --ignore-scripts
```

## 调研链接

- [npm scripts](https://docs.npmjs.com/cli/using-npm/scripts)
- [npm package scripts lifecycle](https://docs.npmjs.com/cli/using-npm/scripts#life-cycle-scripts)
- [OWASP npm Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/NPM_Security_Cheat_Sheet.html)
- [OpenSSF Scorecard](https://github.com/ossf/scorecard)

## 许可证

MIT
