#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { access, readdir } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { Command, Option } from "commander";
import { parseLockfile } from "../parsers/parseLockfile.js";
import { renderJson } from "../reporters/jsonReporter.js";
import { renderMarkdown } from "../reporters/markdownReporter.js";
import { renderTerminal } from "../reporters/terminalReporter.js";
import { loadBuiltinRules } from "../rules/loader.js";
import { createReceipt } from "../scanner/createReceipt.js";
import type { ReceiptStatus } from "../types/receipt.js";
import { parseInstalledBetween } from "../utils/timeWindow.js";

const VERSION = "0.1.0";

type ScanOptions = {
  lockfile?: string;
  project?: string;
  event?: string;
  installedBetween?: string;
  envNames?: string;
  envName?: string[];
  format: "terminal" | "markdown" | "json";
  output?: string;
  ci?: boolean;
  failOn: ReceiptStatus;
};

const program = new Command();

program
  .name("package-blast-receipt")
  .description("Generate a local receipt for npm supply-chain incident exposure.")
  .version(VERSION);

program
  .command("scan")
  .description("Scan a JavaScript lockfile against local incident rules.")
  .option("--lockfile <path>", "Path to package-lock.json or pnpm-lock.yaml.")
  .option("--project <path>", "Project directory where a lockfile should be found.")
  .option("--event <id>", "Event rule ID to scan.")
  .option(
    "--installed-between <window>",
    'Install window in the format "start..end".'
  )
  .option("--env-names <path>", "Text file containing environment variable names.")
  .option(
    "--env-name <name>",
    "Environment variable name to classify. Can be passed more than once.",
    collectValues,
    []
  )
  .addOption(
    new Option("--format <format>", "Output format.")
      .choices(["terminal", "markdown", "json"])
      .default("terminal")
  )
  .option("--output <path>", "Write the report to a file.")
  .option("--ci", "Use CI exit-code behavior.")
  .addOption(
    new Option("--fail-on <status>", "Fail CI at or above this status.")
      .choices([
        "version-hit-window-miss",
        "version-hit-window-unknown",
        "confirmed-hit",
        "inconclusive"
      ])
      .default("confirmed-hit")
  )
  .action(async (options: ScanOptions) => {
    try {
      const receipt = await scan(options);
      const rendered = renderReceipt(receipt, options.format);

      if (options.output) {
        writeFileSync(resolve(options.output), rendered, "utf8");
      } else {
        process.stdout.write(rendered);
      }

      if (
        options.ci &&
        statusRank(receipt.status) >= statusRank(options.failOn)
      ) {
        process.exitCode = 1;
      }
    } catch (error) {
      const scanError = toScanError(error);
      process.stderr.write(`${scanError.message}\n`);
      process.exitCode = scanError.exitCode;
    }
  });

async function scan(options: ScanOptions) {
  const lockfilePath = await resolveLockfile(options);
  const rawLockfile = readFileSync(lockfilePath, "utf8");
  const parsedLockfile = parseLockfile(lockfilePath, rawLockfile);
  const event = selectEvent(options.event);
  const installedWindow = options.installedBetween
    ? parseInstalledBetween(options.installedBetween)
    : undefined;
  const envNames = collectEnvNames(options);

  return createReceipt({
    event,
    lockfile: {
      path: lockfilePath,
      packageManager: parsedLockfile.packageManager
    },
    dependencies: parsedLockfile.dependencies,
    installedWindow,
    envNames,
    version: VERSION
  });
}

async function resolveLockfile(options: ScanOptions): Promise<string> {
  if (options.lockfile) {
    const lockfilePath = resolve(options.lockfile);
    await assertReadable(lockfilePath);
    return lockfilePath;
  }

  const projectPath = resolve(options.project ?? ".");
  const lockfiles = await findProjectLockfiles(projectPath);

  if (lockfiles.length === 0) {
    throw new ScanInputError(
      "No package-lock.json or pnpm-lock.yaml found. Use --lockfile to specify one."
    );
  }

  if (lockfiles.length > 1) {
    throw new ScanInputError(
      `Multiple lockfiles found (${lockfiles
        .map((file) => basename(file))
        .join(", ")}). Use --lockfile to choose one.`
    );
  }

  return lockfiles[0]!;
}

async function findProjectLockfiles(projectPath: string): Promise<string[]> {
  const entries = await readdir(projectPath);
  const candidates = ["pnpm-lock.yaml", "package-lock.json"];
  return candidates
    .filter((candidate) => entries.includes(candidate))
    .map((candidate) => join(projectPath, candidate));
}

async function assertReadable(path: string): Promise<void> {
  try {
    await access(path);
  } catch {
    throw new ScanInputError(`Lockfile not found or not readable: ${path}`);
  }
}

function selectEvent(eventId?: string) {
  const rules = loadBuiltinRules();
  const event = eventId
    ? rules.find((rule) => rule.id === eventId)
    : rules[0];

  if (!event) {
    throw new RuleError(
      eventId
        ? `No built-in event rule found for "${eventId}".`
        : "No built-in event rules were found."
    );
  }

  return event;
}

function collectEnvNames(options: ScanOptions): string[] {
  const namesFromFile = options.envNames
    ? readFileSync(resolve(options.envNames), "utf8")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => line.split("=")[0]!.trim())
    : [];

  return [...namesFromFile, ...(options.envName ?? [])];
}

function renderReceipt(
  receipt: ReturnType<typeof createReceipt>,
  format: ScanOptions["format"]
): string {
  switch (format) {
    case "json":
      return renderJson(receipt);
    case "markdown":
      return renderMarkdown(receipt);
    case "terminal":
      return renderTerminal(receipt);
  }
}

function collectValues(value: string, previous: string[]): string[] {
  return [...previous, value];
}

function statusRank(status: ReceiptStatus): number {
  switch (status) {
    case "no-hit":
      return 0;
    case "version-hit-window-miss":
      return 1;
    case "version-hit-window-unknown":
      return 2;
    case "confirmed-hit":
      return 3;
    case "inconclusive":
      return 4;
  }
}

function toScanError(error: unknown): { message: string; exitCode: number } {
  if (error instanceof ScanInputError || error instanceof RuleError) {
    return {
      message: error.message,
      exitCode: error.exitCode
    };
  }

  const message = error instanceof Error ? error.message : String(error);
  const exitCode = isParseFailure(message) ? 3 : 2;

  return {
    message,
    exitCode
  };
}

function isParseFailure(message: string): boolean {
  return (
    message.includes("package-lock.json") ||
    message.includes("YAML") ||
    message.includes("JSON") ||
    message.includes("lockfile")
  );
}

class ScanInputError extends Error {
  exitCode = 2;
}

class RuleError extends Error {
  exitCode = 4;
}

void (async () => {
  await program.parseAsync();
})();
