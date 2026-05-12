import type { TimeWindow } from "../utils/timeWindow.js";
import { windowsOverlap } from "../utils/timeWindow.js";
import type { EventRule } from "../types/eventRule.js";
import type { ReceiptStatus, ScanFinding } from "../types/receipt.js";

export function calculateStatus(
  findings: ScanFinding[],
  event: EventRule,
  installedWindow?: TimeWindow
): ReceiptStatus {
  if (findings.length === 0) {
    return "no-hit";
  }

  if (!installedWindow || !event.publishedWindow) {
    return "version-hit-window-unknown";
  }

  return windowsOverlap(installedWindow, event.publishedWindow)
    ? "confirmed-hit"
    : "version-hit-window-miss";
}
