export type TimeWindow = {
  start: string;
  end: string;
};

export function parseInstalledBetween(value: string): TimeWindow {
  const [start, end, extra] = value.split("..");

  if (!start || !end || extra !== undefined) {
    throw new Error(
      'Install window must use the format "start..end", for example "2026-05-12T09:00:00Z..2026-05-12T11:00:00Z".'
    );
  }

  const startDate = parseDate(start, "start");
  const endDate = parseDate(end, "end");

  if (startDate.getTime() > endDate.getTime()) {
    throw new Error("Install window start must be before end.");
  }

  return {
    start: startDate.toISOString(),
    end: endDate.toISOString()
  };
}

export function windowsOverlap(left: TimeWindow, right: TimeWindow): boolean {
  const leftStart = Date.parse(left.start);
  const leftEnd = Date.parse(left.end);
  const rightStart = Date.parse(right.start);
  const rightEnd = Date.parse(right.end);

  return leftStart <= rightEnd && rightStart <= leftEnd;
}

function parseDate(value: string, label: string): Date {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid ${label} timestamp: ${value}`);
  }

  return date;
}
