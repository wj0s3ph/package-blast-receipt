import pc from "picocolors";
import type { Receipt } from "../types/receipt.js";

export function renderTerminal(receipt: Receipt): string {
  const lines = [
    pc.bold("PackageBlast Receipt"),
    "",
    pc.bold("Project:"),
    `  Lockfile: ${receipt.lockfile.path}`,
    `  Package manager: ${receipt.lockfile.packageManager}`,
    `  Event: ${receipt.event.id}`,
    "",
    pc.bold("Result:"),
    `  Status: ${colorStatus(receipt.status)}`,
    `  Affected packages found: ${receipt.findings.length}`
  ];

  const directCount = receipt.findings.filter(
    (finding) => finding.dependencyType === "direct"
  ).length;
  const transitiveCount = receipt.findings.filter(
    (finding) => finding.dependencyType === "transitive"
  ).length;

  lines.push(`  Direct dependencies: ${directCount}`);
  lines.push(`  Transitive dependencies: ${transitiveCount}`);

  if (receipt.findings.length > 0) {
    lines.push("", pc.bold("Affected packages:"));
    for (const finding of receipt.findings) {
      lines.push(`  - ${finding.packageName}@${finding.version}`);
      lines.push(`    Type: ${finding.dependencyType}`);
      for (const path of finding.paths) {
        lines.push(`    Path: ${path.join(" -> ")}`);
      }
    }
  }

  if (receipt.credentialHints.length > 0) {
    lines.push("", pc.bold("Credential exposure hints:"));
    for (const hint of receipt.credentialHints) {
      lines.push(`  - ${hint.name}: ${hint.category} (${hint.priority})`);
    }
  }

  if (receipt.recommendedActions.length > 0) {
    lines.push("", pc.bold("Recommended next actions:"));
    for (const [index, action] of receipt.recommendedActions.entries()) {
      lines.push(`  ${index + 1}. ${action}`);
    }
  }

  return `${lines.join("\n")}\n`;
}

function colorStatus(status: Receipt["status"]): string {
  switch (status) {
    case "confirmed-hit":
      return pc.red(status);
    case "version-hit-window-unknown":
      return pc.yellow(status);
    case "version-hit-window-miss":
      return pc.cyan(status);
    case "no-hit":
      return pc.green(status);
    case "inconclusive":
      return pc.magenta(status);
  }
}
