import type { ParsedDependency, ParsedLockfile } from "../types/dependency.js";

type PackageLockPackage = {
  name?: string;
  version?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
};

type PackageLock = {
  packages?: Record<string, PackageLockPackage>;
};

type NodeRecord = {
  path: string;
  name: string;
  version: string;
  dependencies: Record<string, string>;
};

export function parsePackageLock(raw: string): ParsedLockfile {
  const lockfile = JSON.parse(raw) as PackageLock;

  if (!lockfile.packages) {
    throw new Error("package-lock.json must contain a packages object.");
  }

  const root = lockfile.packages[""] ?? {};
  const rootDependencies = mergedDependencies(root, true);
  const nodes = buildNodes(lockfile.packages);
  const pathsByDependency = new Map<string, Set<string>>();

  for (const dependencyName of Object.keys(rootDependencies)) {
    const node = resolveDependency(nodes, "", dependencyName);

    if (node) {
      walkDependencyTree(nodes, node, ["root", node.name], pathsByDependency);
    }
  }

  return {
    packageManager: "npm",
    dependencies: toParsedDependencies(pathsByDependency, nodes)
  };
}

function buildNodes(
  packages: Record<string, PackageLockPackage>
): Map<string, NodeRecord> {
  const nodes = new Map<string, NodeRecord>();

  for (const [packagePath, packageInfo] of Object.entries(packages)) {
    if (packagePath === "" || !packageInfo.version) {
      continue;
    }

    const name = packageInfo.name ?? nameFromPackagePath(packagePath);

    if (!name) {
      continue;
    }

    nodes.set(packagePath, {
      path: packagePath,
      name,
      version: packageInfo.version,
      dependencies: mergedDependencies(packageInfo)
    });
  }

  return nodes;
}

function walkDependencyTree(
  nodes: Map<string, NodeRecord>,
  node: NodeRecord,
  currentPath: string[],
  pathsByDependency: Map<string, Set<string>>,
  activePaths = new Set<string>()
): void {
  if (activePaths.has(node.path)) {
    return;
  }

  const nextActivePaths = new Set(activePaths);
  nextActivePaths.add(node.path);

  const dependencyKey = keyFor(node.name, node.version);
  const existingPaths = pathsByDependency.get(dependencyKey) ?? new Set<string>();
  existingPaths.add(JSON.stringify(currentPath));
  pathsByDependency.set(dependencyKey, existingPaths);

  for (const dependencyName of Object.keys(node.dependencies)) {
    const child = resolveDependency(nodes, node.path, dependencyName);

    if (child) {
      walkDependencyTree(
        nodes,
        child,
        [...currentPath, child.name],
        pathsByDependency,
        nextActivePaths
      );
    }
  }
}

function resolveDependency(
  nodes: Map<string, NodeRecord>,
  fromPath: string,
  dependencyName: string
): NodeRecord | undefined {
  const candidates = candidatePaths(fromPath, dependencyName);

  for (const candidate of candidates) {
    const node = nodes.get(candidate);

    if (node) {
      return node;
    }
  }

  return undefined;
}

function candidatePaths(fromPath: string, dependencyName: string): string[] {
  const candidates: string[] = [];
  let base: string | null = fromPath;

  while (base !== null) {
    candidates.push(
      base ? `${base}/node_modules/${dependencyName}` : `node_modules/${dependencyName}`
    );
    base = parentPackagePath(base);
  }

  return Array.from(new Set(candidates));
}

function parentPackagePath(packagePath: string): string | null {
  if (!packagePath) {
    return null;
  }

  const nestedNodeModulesIndex = packagePath.lastIndexOf("/node_modules/");

  if (nestedNodeModulesIndex === -1) {
    return "";
  }

  return packagePath.slice(0, nestedNodeModulesIndex);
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
        packageManager: "npm"
      } satisfies ParsedDependency;
    })
    .sort(compareDependencies);
}

function mergedDependencies(
  packageInfo: PackageLockPackage,
  includeDevDependencies = false
): Record<string, string> {
  return {
    ...(packageInfo.dependencies ?? {}),
    ...(packageInfo.optionalDependencies ?? {}),
    ...(includeDevDependencies ? packageInfo.devDependencies ?? {} : {})
  };
}

function nameFromPackagePath(packagePath: string): string | undefined {
  const segments = packagePath.split("/");
  const nodeModulesIndex = segments.lastIndexOf("node_modules");

  if (nodeModulesIndex === -1) {
    return undefined;
  }

  const firstNameSegment = segments[nodeModulesIndex + 1];

  if (!firstNameSegment) {
    return undefined;
  }

  if (firstNameSegment.startsWith("@")) {
    const secondNameSegment = segments[nodeModulesIndex + 2];
    return secondNameSegment
      ? `${firstNameSegment}/${secondNameSegment}`
      : undefined;
  }

  return firstNameSegment;
}

function keyFor(name: string, version: string): string {
  return `${name}@${version}`;
}

function compareDependencies(left: ParsedDependency, right: ParsedDependency) {
  return left.name.localeCompare(right.name) || left.version.localeCompare(right.version);
}
