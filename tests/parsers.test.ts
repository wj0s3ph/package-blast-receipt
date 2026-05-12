import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { parsePackageLock } from "../src/parsers/packageLock.js";
import { parsePnpmLock } from "../src/parsers/pnpmLock.js";

const fixture = (name: string) =>
  readFileSync(join(process.cwd(), "tests", "fixtures", name), "utf8");

describe("lockfile parsers", () => {
  test("package-lock restores direct and transitive dependency paths", () => {
    const parsed = parsePackageLock(fixture("package-lock-direct-hit.json"));

    expect(parsed.packageManager).toBe("npm");

    const direct = parsed.dependencies.find(
      (dependency) => dependency.name === "@packageblast/mock-direct"
    );
    expect(direct).toMatchObject({
      version: "1.2.3",
      dependencyType: "direct",
      paths: [["root", "@packageblast/mock-direct"]]
    });

    const transitive = parsed.dependencies.find(
      (dependency) => dependency.name === "@packageblast/mock-transitive"
    );
    expect(transitive).toMatchObject({
      version: "4.5.6",
      dependencyType: "transitive",
      paths: [["root", "safe-lib", "@packageblast/mock-transitive"]]
    });
  });

  test("pnpm lock restores transitive dependency paths from snapshots", () => {
    const parsed = parsePnpmLock(fixture("pnpm-lock-transitive-hit.yaml"));

    expect(parsed.packageManager).toBe("pnpm");

    const transitive = parsed.dependencies.find(
      (dependency) => dependency.name === "@packageblast/mock-transitive"
    );
    expect(transitive).toMatchObject({
      version: "4.5.6",
      dependencyType: "transitive",
      paths: [["root", "safe-lib", "@packageblast/mock-transitive"]]
    });
  });
});
