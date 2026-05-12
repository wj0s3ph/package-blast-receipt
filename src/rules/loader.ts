import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import type { EventRule } from "../types/eventRule.js";

export function loadBuiltinRules(): EventRule[] {
  const builtinsDir = join(dirname(fileURLToPath(import.meta.url)), "builtins");
  const ruleFiles = readdirSync(builtinsDir)
    .filter((file) => file.endsWith(".yaml") || file.endsWith(".yml"))
    .sort();

  return ruleFiles.map((file) => {
    const rule = parse(readFileSync(join(builtinsDir, file), "utf8")) as EventRule;
    assertEventRule(rule, file);
    return rule;
  });
}

function assertEventRule(rule: EventRule, file: string): void {
  if (!rule.id || !rule.title || rule.ecosystem !== "npm") {
    throw new Error(`Invalid event rule metadata in ${file}.`);
  }

  if (!Array.isArray(rule.affectedPackages)) {
    throw new Error(`Event rule ${rule.id} must include affectedPackages.`);
  }

  for (const affectedPackage of rule.affectedPackages) {
    if (!affectedPackage.name || !Array.isArray(affectedPackage.versions)) {
      throw new Error(
        `Event rule ${rule.id} has an invalid affected package entry.`
      );
    }
  }
}
