import type { ParsedDependency, PackageManager } from "../types/dependency.js";
import type { EventRule } from "../types/eventRule.js";
import type { Receipt, ReceiptStatus } from "../types/receipt.js";
import type { TimeWindow } from "../utils/timeWindow.js";
import { analyzeCredentials } from "./analyzeCredentials.js";
import { calculateStatus } from "./calculateStatus.js";
import { matchAffectedPackages } from "./matchAffectedPackages.js";

export type CreateReceiptInput = {
  event: EventRule;
  lockfile: {
    path: string;
    packageManager: PackageManager;
  };
  dependencies: ParsedDependency[];
  installedWindow?: TimeWindow;
  envNames?: string[];
  generatedAt?: string;
  version: string;
};

export function createReceipt(input: CreateReceiptInput): Receipt {
  const findings = matchAffectedPackages(input.dependencies, input.event);
  const status = calculateStatus(
    findings,
    input.event,
    input.installedWindow
  );

  return {
    tool: {
      name: "package-blast-receipt",
      version: input.version
    },
    event: input.event,
    lockfile: input.lockfile,
    installedWindow: input.installedWindow,
    status,
    findings,
    credentialHints: analyzeCredentials(input.envNames ?? []),
    recommendedActions: recommendedActionsFor(status, input.event),
    generatedAt: input.generatedAt ?? new Date().toISOString()
  };
}

function recommendedActionsFor(
  status: ReceiptStatus,
  event: EventRule
): string[] {
  switch (status) {
    case "no-hit":
      return [
        "No affected package versions were found for this event. No rotation is required based on this lockfile."
      ];
    case "version-hit-window-miss":
      return [
        "The affected versions are present, but the provided install window does not overlap the event window. Preserve the scan output with incident notes.",
        "Remove or update affected versions before the next clean install if they are still present."
      ];
    case "confirmed-hit":
    case "version-hit-window-unknown":
    case "inconclusive":
      return event.recommendedActions;
  }
}
