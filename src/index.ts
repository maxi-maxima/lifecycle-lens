import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export interface ScanOptions {
  root: string;
}

export interface LifecycleScript {
  name: string;
  command: string;
  phase: "install" | "publish" | "pack" | "test" | "other";
  riskTags: string[];
}

export interface Finding {
  id: string;
  severity: "info" | "warning" | "error";
  script: string;
  message: string;
}

export interface ScanResult {
  root: string;
  packageName: string;
  scripts: LifecycleScript[];
  findings: Finding[];
}

export interface ReportFiles {
  json: string;
  markdown: string;
}

const INSTALL_SCRIPTS = new Set(["preinstall", "install", "postinstall"]);
const PUBLISH_SCRIPTS = new Set(["prepublish", "prepublishOnly", "publish", "postpublish"]);
const PACK_SCRIPTS = new Set(["prepare", "prepack", "postpack"]);
const TEST_SCRIPTS = new Set(["test", "pretest", "posttest"]);

export async function scanLifecycle(options: ScanOptions): Promise<ScanResult> {
  const root = path.resolve(options.root);
  const packagePath = path.join(root, "package.json");
  const packageJson = JSON.parse(await readFile(packagePath, "utf8")) as {
    name?: unknown;
    scripts?: unknown;
  };
  const rawScripts = isRecord(packageJson.scripts) ? packageJson.scripts : {};
  const scripts = Object.entries(rawScripts)
    .filter((entry): entry is [string, string] => typeof entry[1] === "string")
    .map(([name, command]) => ({
      name,
      command,
      phase: classifyPhase(name),
      riskTags: riskTagsFor(command)
    }))
    .sort((left, right) => phaseRank(left.phase) - phaseRank(right.phase) || left.name.localeCompare(right.name));

  return {
    root,
    packageName: typeof packageJson.name === "string" ? packageJson.name : path.basename(root),
    scripts,
    findings: makeFindings(scripts)
  };
}

export async function writeReports(result: ScanResult, outDir: string): Promise<ReportFiles> {
  const resolved = path.resolve(outDir);
  await mkdir(resolved, { recursive: true });
  const json = path.join(resolved, "lifecycle-lens.json");
  const markdown = path.join(resolved, "lifecycle-lens.md");
  await writeFile(json, `${JSON.stringify(result, null, 2)}\n`, "utf8");
  await writeFile(markdown, renderMarkdown(result), "utf8");
  return { json, markdown };
}

export function renderText(result: ScanResult): string {
  const lines = [
    "Lifecycle Lens",
    `Package: ${result.packageName}`,
    `Root: ${result.root}`,
    `Scripts: ${result.scripts.length}`,
    `Findings: ${result.findings.length}`,
    ""
  ];

  for (const script of result.scripts) {
    lines.push(`${script.name} [${script.phase}]`);
    lines.push(`  command: ${script.command}`);
    lines.push(`  risks: ${script.riskTags.join(", ") || "none"}`);
  }

  if (result.findings.length > 0) {
    lines.push("", "Findings:");
    for (const finding of result.findings) {
      lines.push(`  - [${finding.severity}] ${finding.script}: ${finding.message}`);
    }
  }

  return `${lines.join("\n")}\n`;
}

export function renderMarkdown(result: ScanResult): string {
  const scriptRows = result.scripts
    .map(
      (script) =>
        `| \`${script.name}\` | ${script.phase} | \`${escapePipes(script.command)}\` | ${
          script.riskTags.join(", ") || "none"
        } |`
    )
    .join("\n");
  const findingRows = result.findings
    .map((finding) => `| ${finding.severity} | \`${finding.script}\` | ${finding.id} | ${finding.message} |`)
    .join("\n");

  return `# Lifecycle Lens Report

| Field | Value |
| --- | --- |
| Package | \`${result.packageName}\` |
| Root | \`${result.root}\` |
| Scripts | ${result.scripts.length} |
| Findings | ${result.findings.length} |

## Scripts

| Script | Phase | Command | Risk Tags |
| --- | --- | --- | --- |
${scriptRows || "| - | - | - | - |"}

## Findings

| Severity | Script | Rule | Message |
| --- | --- | --- | --- |
${findingRows || "| - | - | - | - |"}
`;
}

function classifyPhase(name: string): LifecycleScript["phase"] {
  if (INSTALL_SCRIPTS.has(name)) return "install";
  if (PUBLISH_SCRIPTS.has(name)) return "publish";
  if (PACK_SCRIPTS.has(name)) return "pack";
  if (TEST_SCRIPTS.has(name)) return "test";
  return "other";
}

function riskTagsFor(command: string): string[] {
  const tags = new Set<string>();
  if (/\b(curl|wget|Invoke-WebRequest|iwr)\b/i.test(command) || /https?:\/\//i.test(command)) tags.add("network");
  if (/\|\s*(bash|sh|zsh|pwsh|powershell|cmd)\b/i.test(command)) tags.add("pipe-to-shell");
  if (
    /\b(?:node|ruby|perl)\s+-e\b/.test(command) ||
    /\b(?:python|python3|bash|sh|zsh)\s+-c\b/.test(command) ||
    /\b(?:pwsh|powershell)\s+-(?:c|command|e|encodedcommand)\b/i.test(command)
  )
    tags.add("inline-exec");
  if (/\bchmod\s+\+x\b/i.test(command)) tags.add("chmod-exec");
  if (/\brm\s+-rf\b|\bRemove-Item\b.*\b-Recurse\b/i.test(command)) tags.add("destructive");
  if (/\bnpm\s+(install|i)\b|\bpnpm\s+(install|add)\b|\byarn\s+add\b/i.test(command)) tags.add("nested-install");
  return [...tags].sort((left, right) => tagRank(left) - tagRank(right) || left.localeCompare(right));
}

function makeFindings(scripts: LifecycleScript[]): Finding[] {
  const findings: Finding[] = [];
  for (const script of scripts) {
    const tags = new Set(script.riskTags);
    if (script.phase === "install" && tags.has("network") && tags.has("pipe-to-shell")) {
      findings.push({
        id: "install-network-exec",
        severity: "error",
        script: script.name,
        message: "Install lifecycle script downloads from the network and pipes into a shell."
      });
    } else if (script.phase === "install" && tags.has("network")) {
      findings.push({
        id: "install-network",
        severity: "warning",
        script: script.name,
        message: "Install lifecycle script reaches the network."
      });
    }
    if ((script.phase === "install" || script.phase === "publish") && tags.has("destructive")) {
      findings.push({
        id: "destructive-lifecycle",
        severity: "warning",
        script: script.name,
        message: "Lifecycle script contains a destructive filesystem command."
      });
    }
    if ((script.phase === "install" || script.phase === "publish") && tags.has("inline-exec")) {
      findings.push({
        id: "inline-exec-lifecycle",
        severity: "warning",
        script: script.name,
        message: "Lifecycle script executes inline interpreter code."
      });
    }
  }
  return findings.sort((left, right) => left.script.localeCompare(right.script) || left.id.localeCompare(right.id));
}

function phaseRank(phase: LifecycleScript["phase"]): number {
  return { install: 0, pack: 1, publish: 2, test: 3, other: 4 }[phase];
}

function tagRank(tag: string): number {
  return { network: 0, "pipe-to-shell": 1, "inline-exec": 2, "chmod-exec": 3, destructive: 4, "nested-install": 5 }[
    tag
  ] ?? 100;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function escapePipes(value: string): string {
  return value.replaceAll("|", "\\|");
}
