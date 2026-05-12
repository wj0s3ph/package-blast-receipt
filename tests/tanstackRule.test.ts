import { describe, expect, test } from "vitest";
import { parsePackageLock } from "../src/parsers/packageLock.js";
import { loadBuiltinRules } from "../src/rules/loader.js";
import { createReceipt } from "../src/scanner/createReceipt.js";
import { parseInstalledBetween } from "../src/utils/timeWindow.js";

const tanstackFixture = JSON.stringify({
  name: "tanstack-real-packages-fixture",
  version: "1.0.0",
  lockfileVersion: 3,
  requires: true,
  packages: {
    "": {
      name: "tanstack-real-packages-fixture",
      version: "1.0.0",
      dependencies: {
        "@tanstack/react-router": "1.169.5",
        "example-wrapper": "1.0.0"
      }
    },
    "node_modules/@tanstack/react-router": {
      version: "1.169.5",
      dependencies: {
        "@tanstack/router-core": "1.169.8"
      }
    },
    "node_modules/@tanstack/router-core": {
      version: "1.169.8"
    },
    "node_modules/example-wrapper": {
      version: "1.0.0",
      dependencies: {
        "@tanstack/history": "1.161.12"
      }
    },
    "node_modules/@tanstack/history": {
      version: "1.161.12"
    }
  }
});

describe("tanstack-2026-05 built-in event rule", () => {
  test("matches three real affected TanStack packages from GHSA-g7cv-rxg3-hmpx", () => {
    const event = loadBuiltinRules().find(
      (rule) => rule.id === "tanstack-2026-05"
    );
    expect(event).toBeDefined();

    const parsed = parsePackageLock(tanstackFixture);
    const receipt = createReceipt({
      event: event!,
      lockfile: {
        path: "package-lock.json",
        packageManager: parsed.packageManager
      },
      dependencies: parsed.dependencies,
      installedWindow: parseInstalledBetween(
        "2026-05-11T19:21:00Z..2026-05-11T19:25:00Z"
      ),
      generatedAt: "2026-05-12T12:00:00Z",
      version: "0.1.0"
    });

    expect(receipt.status).toBe("confirmed-hit");
    expect(receipt.findings.map((finding) => finding.packageName)).toEqual([
      "@tanstack/history",
      "@tanstack/react-router",
      "@tanstack/router-core"
    ]);
    expect(receipt.findings.map((finding) => finding.version)).toEqual([
      "1.161.12",
      "1.169.5",
      "1.169.8"
    ]);
  });
});
