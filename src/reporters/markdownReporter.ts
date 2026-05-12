import type { Receipt } from "../types/receipt.js";

export function renderMarkdown(receipt: Receipt): string {
  const sections = [
    "# PackageBlast Receipt",
    renderResult(receipt),
    renderAffectedPackages(receipt),
    renderCredentialHints(receipt),
    renderRecommendedActions(receipt),
    renderMetadata(receipt)
  ];

  return `${sections.filter(Boolean).join("\n\n")}\n`;
}

function renderResult(receipt: Receipt): string {
  const statusCopy = statusDescription(receipt.status);

  return [
    "## Result",
    "",
    `Status: \`${receipt.status}\``,
    "",
    statusCopy
  ].join("\n");
}

function renderAffectedPackages(receipt: Receipt): string {
  if (receipt.findings.length === 0) {
    return [
      "## Affected Packages",
      "",
      "No affected package versions were found for this event rule."
    ].join("\n");
  }

  const rows = receipt.findings.flatMap((finding) =>
    finding.paths.map(
      (path) =>
        `| ${finding.packageName} | ${finding.version} | ${finding.dependencyType} | ${path.join(
          " -> "
        )} |`
    )
  );

  return [
    "## Affected Packages",
    "",
    "| Package | Version | Type | Dependency Path |",
    "|---|---:|---|---|",
    ...rows
  ].join("\n");
}

function renderCredentialHints(receipt: Receipt): string {
  if (receipt.credentialHints.length === 0) {
    return "";
  }

  return [
    "## Credential Exposure Hints",
    "",
    "| Variable | Category | Priority |",
    "|---|---|---|",
    ...receipt.credentialHints.map(
      (hint) => `| ${hint.name} | ${hint.category} | ${hint.priority} |`
    )
  ].join("\n");
}

function renderRecommendedActions(receipt: Receipt): string {
  if (receipt.recommendedActions.length === 0) {
    return "";
  }

  return [
    "## Recommended Actions",
    "",
    ...receipt.recommendedActions.map((action, index) => `${index + 1}. ${action}`)
  ].join("\n");
}

function renderMetadata(receipt: Receipt): string {
  return [
    "## Metadata",
    "",
    `- Event: \`${receipt.event.id}\` (${receipt.event.title})`,
    `- Lockfile: \`${receipt.lockfile.path}\``,
    `- Package manager: \`${receipt.lockfile.packageManager}\``,
    `- Generated at: \`${receipt.generatedAt}\``
  ].join("\n");
}

function statusDescription(status: Receipt["status"]): string {
  switch (status) {
    case "confirmed-hit":
      return "This project contains affected package versions and the provided install window overlaps the malicious publish window.";
    case "version-hit-window-unknown":
      return "This project contains affected package versions, but no install window was provided, so exposure cannot be confirmed or ruled out.";
    case "version-hit-window-miss":
      return "This project contains affected package versions, but the provided install window does not overlap the malicious publish window.";
    case "no-hit":
      return "No affected package versions were found for the selected event rule.";
    case "inconclusive":
      return "The scan could not make a complete determination.";
  }
}
