# 安全说明

`lifecycle-lens` 读取 `package.json` 并报告脚本文本。扫描时不应该执行 package scripts、安装依赖或访问网络。

## 报告方式

如果发现安全问题，请优先通过 GitHub private advisory 报告；不可用时可直接联系维护者。

## 范围

安全相关问题包括：

- 执行 package scripts
- 分析过程中安装依赖
- 读取请求包根目录之外的文件
- 将 package 元数据发送到网络

漏标风险标签通常是普通 bug；除非对已文档化模式造成实质误导的安全输出，否则不算安全漏洞。
