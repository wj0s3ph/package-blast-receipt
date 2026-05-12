export type RiskCategory =
  | "github"
  | "npm"
  | "cloud"
  | "ssh"
  | "vault"
  | "database"
  | "webhook"
  | "server-cluster"
  | "unknown";

export type Reference = {
  title?: string;
  url: string;
};

export type AffectedPackageRule = {
  name: string;
  versions: string[];
};

export type EventRule = {
  id: string;
  title: string;
  ecosystem: "npm";
  publishedWindow?: {
    start: string;
    end: string;
  };
  detectedAt?: string;
  affectedPackages: AffectedPackageRule[];
  riskCategories: RiskCategory[];
  recommendedActions: string[];
  references?: Reference[];
};
