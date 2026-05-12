import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { parsePackageLock } from "../src/parsers/packageLock.js";
import { analyzeCredentials } from "../src/scanner/analyzeCredentials.js";
import { createReceipt } from "../src/scanner/createReceipt.js";
import { parseInstalledBetween } from "../src/utils/timeWindow.js";
import type { EventRule } from "../src/types/eventRule.js";

const fixture = (name: string) =>
  readFileSync(join(process.cwd(), "tests", "fixtures", name), "utf8");

const mockEvent: EventRule = {
  id: "mock-npm-supply-chain-2026-05",
  title: "Mock npm supply-chain compromise",
  ecosystem: "npm",
  publishedWindow: {
    start: "2026-05-12T09:00:00Z",
    end: "2026-05-12T11:00:00Z"
  },
  affectedPackages: [
    {
      name: "@packageblast/mock-direct",
      versions: ["1.2.3"]
    },
    {
      name: "@packageblast/mock-transitive",
      versions: ["4.5.6"]
    }
  ],
  riskCategories: ["github", "npm", "cloud", "ssh", "vault"],
  recommendedActions: [
    "Confirm whether dependency installation happened during the affected publish window.",
    "Rotate reachable high-priority credentials.",
    "Rebuild from a clean environment."
  ]
};

describe("scanner", () => {
  test("creates a confirmed-hit receipt when affected versions overlap the install window", () => {
    const parsed = parsePackageLock(fixture("package-lock-direct-hit.json"));
    const receipt = createReceipt({
      event: mockEvent,
      lockfile: {
        path: "package-lock.json",
        packageManager: parsed.packageManager
      },
      dependencies: parsed.dependencies,
      installedWindow: parseInstalledBetween(
        "2026-05-12T10:00:00Z..2026-05-12T10:30:00Z"
      ),
      envNames: ["GITHUB_TOKEN", "AWS_SECRET_ACCESS_KEY", "DATABASE_URL"],
      generatedAt: "2026-05-12T12:00:00Z",
      version: "0.1.0"
    });

    expect(receipt.status).toBe("confirmed-hit");
    expect(receipt.findings).toHaveLength(2);
    expect(receipt.findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          packageName: "@packageblast/mock-direct",
          dependencyType: "direct"
        }),
        expect.objectContaining({
          packageName: "@packageblast/mock-transitive",
          dependencyType: "transitive"
        })
      ])
    );
    expect(receipt.credentialHints).toEqual([
      { name: "GITHUB_TOKEN", category: "github", priority: "high" },
      { name: "AWS_SECRET_ACCESS_KEY", category: "cloud", priority: "high" },
      { name: "DATABASE_URL", category: "database", priority: "medium" }
    ]);
  });

  test("marks a version hit as window unknown when no install window is provided", () => {
    const parsed = parsePackageLock(fixture("package-lock-direct-hit.json"));
    const receipt = createReceipt({
      event: mockEvent,
      lockfile: {
        path: "package-lock.json",
        packageManager: parsed.packageManager
      },
      dependencies: parsed.dependencies,
      generatedAt: "2026-05-12T12:00:00Z",
      version: "0.1.0"
    });

    expect(receipt.status).toBe("version-hit-window-unknown");
  });

  test("marks a clean lockfile as no-hit", () => {
    const parsed = parsePackageLock(fixture("package-lock-clean.json"));
    const receipt = createReceipt({
      event: mockEvent,
      lockfile: {
        path: "package-lock.json",
        packageManager: parsed.packageManager
      },
      dependencies: parsed.dependencies,
      generatedAt: "2026-05-12T12:00:00Z",
      version: "0.1.0"
    });

    expect(receipt.status).toBe("no-hit");
    expect(receipt.findings).toHaveLength(0);
    expect(receipt.recommendedActions).toEqual([
      "No affected package versions were found for this event. No rotation is required based on this lockfile."
    ]);
  });

  test("classifies credential names without reading values", () => {
    expect(
      analyzeCredentials([
        "GH_TOKEN",
        "NODE_AUTH_TOKEN",
        "SSH_PRIVATE_KEY",
        "VAULT_TOKEN",
        "POSTGRES_PASSWORD",
        "DISCORD_WEBHOOK"
      ])
    ).toEqual([
      { name: "GH_TOKEN", category: "github", priority: "high" },
      { name: "NODE_AUTH_TOKEN", category: "npm", priority: "high" },
      { name: "SSH_PRIVATE_KEY", category: "ssh", priority: "high" },
      { name: "VAULT_TOKEN", category: "vault", priority: "high" },
      { name: "POSTGRES_PASSWORD", category: "database", priority: "medium" },
      { name: "DISCORD_WEBHOOK", category: "webhook", priority: "medium" }
    ]);
  });
});
