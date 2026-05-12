import type { PackageManager, DependencyType } from "./dependency.js";
import type { EventRule, RiskCategory } from "./eventRule.js";
import type { TimeWindow } from "../utils/timeWindow.js";

export type ReceiptStatus =
  | "confirmed-hit"
  | "version-hit-window-unknown"
  | "version-hit-window-miss"
  | "no-hit"
  | "inconclusive";

export type ScanFinding = {
  packageName: string;
  version: string;
  eventId: string;
  dependencyType: DependencyType;
  paths: string[][];
  matchedRule: {
    packageName: string;
    version: string;
  };
};

export type CredentialHint = {
  name: string;
  category: RiskCategory;
  priority: "high" | "medium" | "low";
};

export type Receipt = {
  tool: {
    name: "package-blast-receipt";
    version: string;
  };
  event: EventRule;
  lockfile: {
    path: string;
    packageManager: PackageManager;
  };
  installedWindow?: TimeWindow;
  status: ReceiptStatus;
  findings: ScanFinding[];
  credentialHints: CredentialHint[];
  recommendedActions: string[];
  generatedAt: string;
};
