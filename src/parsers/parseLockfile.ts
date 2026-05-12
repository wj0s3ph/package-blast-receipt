import { basename } from "node:path";
import type { ParsedLockfile } from "../types/dependency.js";
import { parsePackageLock } from "./packageLock.js";
import { parsePnpmLock } from "./pnpmLock.js";

export function parseLockfile(path: string, raw: string): ParsedLockfile {
  const fileName = basename(path);

  if (fileName === "package-lock.json") {
    return parsePackageLock(raw);
  }

  if (fileName === "pnpm-lock.yaml") {
    return parsePnpmLock(raw);
  }

  if (fileName === "yarn.lock") {
    throw new Error("yarn.lock support is planned after the npm and pnpm MVP.");
  }

  throw new Error(
    "Unsupported lockfile. Use package-lock.json or pnpm-lock.yaml for the MVP."
  );
}
