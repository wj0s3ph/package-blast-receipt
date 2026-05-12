export type PackageManager = "npm" | "pnpm" | "yarn";

export type DependencyType = "direct" | "transitive" | "unknown";

export type ParsedDependency = {
  name: string;
  version: string;
  dependencyType: DependencyType;
  paths: string[][];
  packageManager: PackageManager;
};

export type ParsedLockfile = {
  packageManager: PackageManager;
  dependencies: ParsedDependency[];
};
