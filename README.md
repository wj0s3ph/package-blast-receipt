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
  --event mock-npm-supply-chain-2026-05 \
  --installed-between "2026-05-12T09:00:00Z..2026-05-12T11:00:00Z" \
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
