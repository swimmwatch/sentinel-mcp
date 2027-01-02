export const logLevels = ['debug', 'info', 'warn', 'error'] as const;

export type LogLevel = (typeof logLevels)[number];

/** Scalar fields chosen at the call site. Objects and errors are excluded so they cannot leak. */
export type LogFields = Readonly<Record<string, boolean | number | string>>;

export type Log = (level: LogLevel, component: string, event: string, fields?: LogFields) => void;

/** Create a logger that writes one JSON object per line and drops events below the threshold. */
export function createLogger(threshold: LogLevel, write: (line: string) => void): Log {
  const minimum = logLevels.indexOf(threshold);

  return (level, component, event, fields = {}) => {
    if (logLevels.indexOf(level) < minimum) return;

    const standard = { time: new Date().toISOString(), level, component, event };
    // The second spread keeps standard fields first and prevents overriding them.
    write(`${JSON.stringify({ ...standard, ...fields, ...standard })}\n`);
  };
}
