import type { ParsedDependency } from "../types/dependency.js";
import type { EventRule } from "../types/eventRule.js";
import type { ScanFinding } from "../types/receipt.js";

export function matchAffectedPackages(
  dependencies: ParsedDependency[],
  event: EventRule
): ScanFinding[] {
  const rules = new Map(
    event.affectedPackages.map((affectedPackage) => [
      affectedPackage.name,
      new Set(affectedPackage.versions)
    ])
  );

  return dependencies.flatMap((dependency) => {
    const affectedVersions = rules.get(dependency.name);

    if (!affectedVersions?.has(dependency.version)) {
      return [];
    }

    return [
      {
        packageName: dependency.name,
        version: dependency.version,
        eventId: event.id,
        dependencyType: dependency.dependencyType,
        paths: dependency.paths,
        matchedRule: {
          packageName: dependency.name,
          version: dependency.version
        }
      }
    ];
  });
}
