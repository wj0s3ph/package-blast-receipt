# PackageBlast Receipt

PackageBlast Receipt is a local-first CLI that checks whether your JavaScript
project lockfile contains package versions associated with a specific npm
supply-chain incident.

It helps answer:

- Did this project include an affected package version?
- Was it direct or transitive?
- Could the install have happened during the malicious publish window?
- Which credential names on the build or deploy host deserve priority review?
- What should we rotate first?

It does not upload your lockfile. It does not read secret values. It generates a
local receipt you can paste into an incident report, GitHub issue, or security
review.

## Status

This repository currently contains the MVP CLI foundation:

- `package-lock.json` parsing
- `pnpm-lock.yaml` parsing
- exact affected-version matching
- install-window overlap status
- environment variable name classification
- terminal, Markdown, and JSON reports
- CI exit-code mode
- a real TanStack 2026-05 incident rule sourced from GHSA-g7cv-rxg3-hmpx
- a mock built-in incident rule for isolated end-to-end demos

The TanStack rule uses the official GitHub Security Advisory package/version
table and TanStack's postmortem publish window.

## Built-in Event Rules

PackageBlast Receipt ships with local YAML rules in
[`src/rules/builtins`](src/rules/builtins). Scans do not fetch rules from the
network.

| Rule ID | Type | Coverage | Source |
|---|---|---|---|
| `tanstack-2026-05` | Real incident | 42 `@tanstack/*` packages, 84 exact malicious versions | [TanStack postmortem](https://tanstack.com/blog/npm-supply-chain-compromise-postmortem), [GitHub Security Advisory GHSA-g7cv-rxg3-hmpx](https://github.com/TanStack/router/security/advisories/GHSA-g7cv-rxg3-hmpx) |
| `mock-npm-supply-chain-2026-05` | Demo fixture | 2 synthetic packages for tests and demos | Local-only test rule |

### `tanstack-2026-05`

TanStack's official postmortem states that the malicious publish window was
approximately 2026-05-11 19:20-19:26 UTC. The GitHub Security Advisory lists
the affected package names, exact vulnerable versions, and patched versions.

Rule metadata:

| Field | Value |
|---|---|
| Event ID | `tanstack-2026-05` |
| Ecosystem | `npm` |
| Publish window | `2026-05-11T19:20:00Z..2026-05-11T19:26:59Z` |
| Affected packages | 42 |
| Affected versions | 84 exact versions |
| Primary risks | Cloud, GitHub, npm, SSH, Vault, server/cluster credentials |

Example affected packages used by the local demo fixture:

| Package | Affected versions | Patched version |
|---|---|---|
| `@tanstack/react-router` | `1.169.5`, `1.169.8` | `1.169.9` |
| `@tanstack/router-core` | `1.169.5`, `1.169.8` | `1.169.9` |
| `@tanstack/history` | `1.161.9`, `1.161.12` | `1.161.13` |

The full package/version list lives in
[`src/rules/builtins/tanstack-2026-05.yaml`](src/rules/builtins/tanstack-2026-05.yaml).

Run the real-rule demo:

```bash
npm run demo:tanstack-three
```

Or scan your own lockfile:

```bash
npx package-blast-receipt scan \
  --lockfile package-lock.json \
  --event tanstack-2026-05 \
  --installed-between "2026-05-11T19:20:00Z..2026-05-11T19:30:00Z" \
  --format markdown
```

### `mock-npm-supply-chain-2026-05`

This rule is intentionally synthetic. It exists so contributors can test parser,
scanner, reporter, and CI behavior without downloading or installing real
compromised package versions.

| Package | Affected versions |
|---|---|
| `@packageblast/mock-direct` | `1.2.3` |
| `@packageblast/mock-transitive` | `4.5.6` |

## Usage

```bash
npx package-blast-receipt scan --lockfile package-lock.json
```

Scan a project directory and auto-detect a single supported lockfile:

```bash
npx package-blast-receipt scan --project .
```

Generate a Markdown receipt:

```bash
npx package-blast-receipt scan \
  --lockfile pnpm-lock.yaml \
  --event tanstack-2026-05 \
  --installed-between "2026-05-11T19:20:00Z..2026-05-11T19:30:00Z" \
  --env-names env-names.txt \
  --format markdown \
  --output packageblast-receipt.md
```

Use JSON in automation:

```bash
npx package-blast-receipt scan --lockfile package-lock.json --format json
```

Fail CI when a confirmed hit is found:

```bash
npx package-blast-receipt scan \
  --lockfile package-lock.json \
  --ci \
  --fail-on confirmed-hit
```

## Local Development

```bash
npm install
npm test
npm run typecheck
npm run build
```

Demo fixtures:

```bash
npm run demo:clean
npm run demo:direct-hit
npm run demo:transitive-hit
npm run demo:tanstack-three
```

## Supported Lockfiles

| Lockfile | Package manager | MVP status |
|---|---|---|
| `package-lock.json` | npm | Supported |
| `pnpm-lock.yaml` | pnpm | Supported |
| `yarn.lock` | Yarn Classic / Berry | Planned |

## Privacy Model

PackageBlast Receipt is designed for local incident response:

- No default network access during scans
- No lockfile upload
- No secret value reading
- Environment input is limited to variable names
- Built-in rules are loaded from local files
