import type { CredentialHint } from "../types/receipt.js";
import type { RiskCategory } from "../types/eventRule.js";

export function analyzeCredentials(names: string[]): CredentialHint[] {
  return names
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => {
      const category = categorize(name);

      return {
        name,
        category,
        priority: priorityFor(category)
      };
    });
}

function categorize(name: string): RiskCategory {
  const upper = name.toUpperCase();

  if (upper === "GITHUB_TOKEN" || upper === "GH_TOKEN") {
    return "github";
  }

  if (upper === "NPM_TOKEN" || upper === "NODE_AUTH_TOKEN") {
    return "npm";
  }

  if (
    upper.startsWith("AWS_") ||
    upper.startsWith("GCP_") ||
    upper.startsWith("AZURE_")
  ) {
    return "cloud";
  }

  if (upper.startsWith("SSH_") || upper.endsWith("_PRIVATE_KEY")) {
    return "ssh";
  }

  if (upper === "VAULT_TOKEN") {
    return "vault";
  }

  if (
    upper === "DATABASE_URL" ||
    upper.startsWith("POSTGRES_") ||
    upper.startsWith("MYSQL_")
  ) {
    return "database";
  }

  if (
    upper === "SLACK_WEBHOOK" ||
    upper === "DISCORD_WEBHOOK" ||
    upper.includes("SLACK_WEBHOOK") ||
    upper.includes("DISCORD_WEBHOOK")
  ) {
    return "webhook";
  }

  return "unknown";
}

function priorityFor(category: RiskCategory): CredentialHint["priority"] {
  if (
    category === "github" ||
    category === "npm" ||
    category === "cloud" ||
    category === "ssh" ||
    category === "vault"
  ) {
    return "high";
  }

  if (category === "database" || category === "webhook") {
    return "medium";
  }

  return "low";
}
