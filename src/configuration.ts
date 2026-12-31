import { type LogLevel, logLevels } from '#src/logger';

export const logLevelVariable = 'SENTINEL_MCP_LOG_LEVEL';

export interface Configuration {
  readonly logLevel: LogLevel;
}

/** Names the rejected setting without repeating its value. */
export class ConfigurationError extends Error {
  readonly code = 'invalid_configuration';
  readonly field: string;

  constructor(field: string, expected: string) {
    super(`${field} must be ${expected}`);
    this.name = 'ConfigurationError';
    this.field = field;
  }
}

function isLogLevel(value: string): value is LogLevel {
  return (logLevels as readonly string[]).includes(value);
}

export function readConfiguration(env: NodeJS.ProcessEnv): Configuration {
  const logLevel = env[logLevelVariable] ?? 'info';
  if (!isLogLevel(logLevel)) {
    throw new ConfigurationError(logLevelVariable, `one of ${logLevels.join(', ')}`);
  }
  return { logLevel };
}
