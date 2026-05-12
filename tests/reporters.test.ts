import { describe, expect, test } from "vitest";
import { renderJson } from "../src/reporters/jsonReporter.js";
import { renderMarkdown } from "../src/reporters/markdownReporter.js";
import type { Receipt } from "../src/types/receipt.js";

const receipt: Receipt = {
  tool: {
    name: "package-blast-receipt",
    version: "0.1.0"
  },
  event: {
    id: "mock-npm-supply-chain-2026-05",
    title: "Mock npm supply-chain compromise",
    ecosystem: "npm",
    affectedPackages: [
      {
        name: "@packageblast/mock-transitive",
        versions: ["4.5.6"]
      }
    ],
    riskCategories: ["github"],
    recommendedActions: ["Rotate reachable high-priority credentials."]
  },
  lockfile: {
    path: "pnpm-lock.yaml",
    packageManager: "pnpm"
  },
  status: "version-hit-window-unknown",
  findings: [
    {
      packageName: "@packageblast/mock-transitive",
      version: "4.5.6",
      eventId: "mock-npm-supply-chain-2026-05",
      dependencyType: "transitive",
      paths: [["root", "safe-lib", "@packageblast/mock-transitive"]],
      matchedRule: {
        packageName: "@packageblast/mock-transitive",
        version: "4.5.6"
      }
    }
  ],
  credentialHints: [
    {
      name: "GITHUB_TOKEN",
      category: "github",
      priority: "high"
    }
  ],
  recommendedActions: ["Rotate reachable high-priority credentials."],
  generatedAt: "2026-05-12T12:00:00Z"
};

describe("reporters", () => {
  test("renders stable JSON for automation", () => {
    const rendered = renderJson(receipt);
    const parsed = JSON.parse(rendered);

    expect(parsed.tool.name).toBe("package-blast-receipt");
    expect(parsed.status).toBe("version-hit-window-unknown");
    expect(parsed.findings[0].paths).toEqual([
      ["root", "safe-lib", "@packageblast/mock-transitive"]
    ]);
  });

  test("renders a markdown receipt with affected packages and credential hints", () => {
    const rendered = renderMarkdown(receipt);

    expect(rendered).toContain("# PackageBlast Receipt");
    expect(rendered).toContain("Status: `version-hit-window-unknown`");
    expect(rendered).toContain(
      "| @packageblast/mock-transitive | 4.5.6 | transitive | root -> safe-lib -> @packageblast/mock-transitive |"
    );
    expect(rendered).toContain("| GITHUB_TOKEN | github | high |");
    expect(rendered).toContain("Rotate reachable high-priority credentials.");
  });
});
