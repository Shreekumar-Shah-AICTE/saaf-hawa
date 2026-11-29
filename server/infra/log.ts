/**
 * One structured JSON line per event, collected by the platform's function logs. Callers pass
 * only outcomes, counts and timings: never request text, IPs, keys or tokens.
 */
export type LogFields = Readonly<Record<string, string | number | boolean>>;

export interface Logger {
  info(event: string, fields?: LogFields): void;
  warn(event: string, fields?: LogFields): void;
}

const MAX_ERROR_TEXT = 160;

/** The error's name and the start of its message, for a log line (no stack, no payload). O(1). */
export function errorFields(error: unknown): LogFields {
  if (!(error instanceof Error)) return { error: 'non-error value thrown' };
  return { error: `${error.name}: ${error.message.slice(0, MAX_ERROR_TEXT)}` };
}

function write(level: 'info' | 'warn', event: string, fields: LogFields = {}): void {
  process.stdout.write(
    `${JSON.stringify({ level, event, at: new Date().toISOString(), ...fields })}\n`,
  );
}

/** Writes JSON lines to stdout. O(1) per line. */
export const stdoutLogger: Logger = {
  info: (event, fields) => {
    write('info', event, fields);
  },
  warn: (event, fields) => {
    write('warn', event, fields);
  },
};
