import { parse } from "yaml";
import type { ParsedDependency, ParsedLockfile } from "../types/dependency.js";

type PnpmDependencyValue =
  | string
  | {
      version?: string;
      specifier?: string;
    };

type PnpmPackageInfo = {
  dependencies?: Record<string, PnpmDependencyValue>;
  optionalDependencies?: Record<string, PnpmDependencyValue>;
};

type PnpmImporter = PnpmPackageInfo & {
  devDependencies?: Record<string, PnpmDependencyValue>;
};

type PnpmLock = {
  importers?: Record<string, PnpmImporter>;
  packages?: Record<string, PnpmPackageInfo>;
  snapshots?: Record<string, PnpmPackageInfo>;
};

type NodeRecord = {
  key: string;
  name: string;
  version: string;
  dependencies: Record<string, PnpmDependencyValue>;
};

export function parsePnpmLock(raw: string): ParsedLockfile {
  const lockfile = parse(raw) as PnpmLock;
  const nodes = buildNodes(lockfile);
  const nodeByNameAndVersion = new Map(
    Array.from(nodes.values()).map((node) => [
      keyFor(node.name, node.version),
      node
    ])
  );
  const rootDependencies = collectRootDependencies(lockfile.importers);
  const pathsByDependency = new Map<string, Set<string>>();

  for (const [dependencyName, dependencyValue] of Object.entries(rootDependencies)) {
    const version = normalizeDependencyVersion(dependencyValue);
    const node = version
      ? nodeByNameAndVersion.get(keyFor(dependencyName, version))
      : undefined;

    if (node) {
      walkDependencyTree(
        nodeByNameAndVersion,
        node,
        ["root", node.name],
        pathsByDependency
      );
    }
  }

  return {
    packageManager: "pnpm",
    dependencies: toParsedDependencies(pathsByDependency, nodes)
  };
}

function buildNodes(lockfile: PnpmLock): Map<string, NodeRecord> {
  const allKeys = new Set([
    ...Object.keys(lockfile.packages ?? {}),
    ...Object.keys(lockfile.snapshots ?? {})
  ]);
  const nodes = new Map<string, NodeRecord>();

  for (const packageKey of allKeys) {
    const parsedKey = parsePackageKey(packageKey);

    if (!parsedKey) {
      continue;
    }

    const packageInfo = {
      ...(lockfile.packages?.[packageKey] ?? {}),
      ...(lockfile.snapshots?.[packageKey] ?? {})
    };

    nodes.set(packageKey, {
      key: packageKey,
      name: parsedKey.name,
      version: parsedKey.version,
      dependencies: mergedDependencies(packageInfo)
    });
  }

  return nodes;
}

function walkDependencyTree(
  nodeByNameAndVersion: Map<string, NodeRecord>,
  node: NodeRecord,
  currentPath: string[],
  pathsByDependency: Map<string, Set<string>>,
  activeKeys = new Set<string>()
): void {
  if (activeKeys.has(node.key)) {
    return;
  }

  const nextActiveKeys = new Set(activeKeys);
  nextActiveKeys.add(node.key);

  const dependencyKey = keyFor(node.name, node.version);
  const existingPaths = pathsByDependency.get(dependencyKey) ?? new Set<string>();
  existingPaths.add(JSON.stringify(currentPath));
  pathsByDependency.set(dependencyKey, existingPaths);

  for (const [dependencyName, dependencyValue] of Object.entries(node.dependencies)) {
    const version = normalizeDependencyVersion(dependencyValue);
    const child = version
      ? nodeByNameAndVersion.get(keyFor(dependencyName, version))
      : undefined;

    if (child) {
      walkDependencyTree(
        nodeByNameAndVersion,
        child,
        [...currentPath, child.name],
        pathsByDependency,
        nextActiveKeys
      );
    }
  }
}

function toParsedDependencies(
  pathsByDependency: Map<string, Set<string>>,
  nodes: Map<string, NodeRecord>
): ParsedDependency[] {
  const nodeByKey = new Map(
    Array.from(nodes.values()).map((node) => [keyFor(node.name, node.version), node])
  );

  return Array.from(pathsByDependency.entries())
    .map(([dependencyKey, serializedPaths]) => {
      const node = nodeByKey.get(dependencyKey);
      const paths = Array.from(serializedPaths).map(
        (serializedPath) => JSON.parse(serializedPath) as string[]
      );
      const hasDirectPath = paths.some((path) => path.length === 2);

      if (!node) {
        throw new Error(`Could not resolve dependency key ${dependencyKey}.`);
      }

      return {
        name: node.name,
        version: node.version,
        dependencyType: hasDirectPath ? "direct" : "transitive",
        paths,
        packageManager: "pnpm"
      } satisfies ParsedDependency;
    })
    .sort(compareDependencies);
}

function collectRootDependencies(
  importers: PnpmLock["importers"] = {}
): Record<string, PnpmDependencyValue> {
  return Object.values(importers).reduce<Record<string, PnpmDependencyValue>>(
    (dependencies, importer) => ({
      ...dependencies,
      ...(importer.dependencies ?? {}),
      ...(importer.optionalDependencies ?? {}),
      ...(importer.devDependencies ?? {})
    }),
    {}
  );
}

function mergedDependencies(
  packageInfo: PnpmPackageInfo
): Record<string, PnpmDependencyValue> {
  return {
    ...(packageInfo.dependencies ?? {}),
    ...(packageInfo.optionalDependencies ?? {})
  };
}

function parsePackageKey(
  packageKey: string
): { name: string; version: string } | undefined {
  const normalized = packageKey.replace(/^\//, "").split("(")[0] ?? "";
  const versionSeparator = normalized.lastIndexOf("@");

  if (versionSeparator <= 0) {
    return undefined;
  }

  const name = normalized.slice(0, versionSeparator);
  const version = normalizeVersionString(normalized.slice(versionSeparator + 1));

  if (!name || !version) {
    return undefined;
  }

  return {
    name,
    version
  };
}

function normalizeDependencyVersion(
  dependencyValue: PnpmDependencyValue
): string | undefined {
  const rawVersion =
    typeof dependencyValue === "string"
      ? dependencyValue
      : dependencyValue.version ?? dependencyValue.specifier;

  if (!rawVersion || rawVersion.startsWith("link:") || rawVersion.startsWith("workspace:")) {
    return undefined;
  }

  return normalizeVersionString(rawVersion);
}

function normalizeVersionString(version: string): string {
  return version.split("(")[0]?.split("_")[0] ?? version;
}

function keyFor(name: string, version: string): string {
  return `${name}@${version}`;
}

function compareDependencies(left: ParsedDependency, right: ParsedDependency) {
  return left.name.localeCompare(right.name) || left.version.localeCompare(right.version);
}
