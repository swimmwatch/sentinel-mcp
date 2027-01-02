import { isAbsolute, parse, sep } from 'node:path';
import { type LogLevel, logLevels } from '#src/logger';

export const logLevelVariable = 'SENTINEL_MCP_LOG_LEVEL';
const databasePathVariable = 'SENTINEL_MCP_DATABASE_PATH';
export const httpVariables = {
  mcpPort: 'SENTINEL_MCP_HTTP_PORT',
  healthPort: 'SENTINEL_MCP_HEALTH_PORT',
  allowedHosts: 'SENTINEL_MCP_HTTP_ALLOWED_HOSTS',
  allowedOrigins: 'SENTINEL_MCP_HTTP_ALLOWED_ORIGINS',
  resource: 'SENTINEL_MCP_HTTP_RESOURCE',
  issuer: 'SENTINEL_MCP_HTTP_ISSUER',
  jwksUrl: 'SENTINEL_MCP_HTTP_JWKS_URL',
  scope: 'SENTINEL_MCP_HTTP_SCOPE',
  ownerSubject: 'SENTINEL_MCP_HTTP_OWNER_SUBJECT',
  databasePath: databasePathVariable,
} as const;

export interface Configuration {
  readonly logLevel: LogLevel;
}

export interface HttpConfiguration {
  readonly mcpPort: number;
  readonly healthPort: number;
  readonly allowedHosts: readonly string[];
  readonly allowedOrigins: readonly string[];
  readonly resource: string;
  readonly issuer: string;
  readonly jwksUrl: string;
  readonly scope: string;
  readonly ownerSubject: string;
  readonly databasePath: string;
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

const maximumPort = 65_535;
const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);

function readRequired(env: NodeJS.ProcessEnv, field: string): string {
  const raw = env[field];
  if (raw === undefined) throw new ConfigurationError(field, 'set');
  const trimmed = raw.trim();
  const hasControl = /\p{Cc}/u.test(raw);
  if (trimmed === '' || trimmed !== raw || hasControl) {
    throw new ConfigurationError(field, 'nonempty without surrounding whitespace or control characters');
  }
  return raw;
}

/** Require an explicit file path, not a SQLite URI, memory database, or relative location. */
export function readDatabasePath(env: NodeJS.ProcessEnv): string {
  const path = readRequired(env, databasePathVariable);
  const { root, base } = parse(path);
  const notFile = base === '' || base === '.' || base === '..' || path.endsWith(sep) || path.endsWith('/');
  const hasDrive = /^[a-z]:[\\/]$/iu.test(root);
  const hasAlternateStream = path.includes(':', root.length);
  const nonlocalWindowsPath = sep === '\\' && (!hasDrive || hasAlternateStream);
  if (!isAbsolute(path) || notFile || nonlocalWindowsPath) {
    throw new ConfigurationError(databasePathVariable, 'an absolute local file path');
  }
  return path;
}

function readPort(env: NodeJS.ProcessEnv, field: string): number {
  const raw = readRequired(env, field);
  const port = Number(raw);
  const isDecimal = /^\d+$/u.test(raw);
  if (!isDecimal || port < 1 || port > maximumPort) {
    throw new ConfigurationError(field, 'a TCP port from 1 to 65535');
  }
  return port;
}

function isHost(value: string): boolean {
  if (!/^(?:[\w.-]+|\[[\da-f:.]+\])(?::\d+)?$/iu.test(value)) return false;
  const url = URL.parse(`http://${value}`);
  return url !== null && url.port !== '0';
}

function isOrigin(value: string): boolean {
  const url = URL.parse(value);
  return (
    url !== null &&
    (url.protocol === 'https:' || url.protocol === 'http:') &&
    url.port !== '0' &&
    url.origin === value
  );
}

function readList(env: NodeJS.ProcessEnv, field: string, valid: (item: string) => boolean): string[] {
  const values = readRequired(env, field)
    .split(',')
    .map((item) => item.trim());
  if (!values.every(valid)) throw new ConfigurationError(field, 'a comma-separated list of valid values');
  return values;
}

function readHttpUrl(env: NodeJS.ProcessEnv, field: string): string {
  const raw = readRequired(env, field);
  const url = URL.parse(raw);
  const hasAuthority = /^https?:\/\/[^/?@]+(?:[/?]|$)/u.test(raw);
  const hasInvalidCharacter = /[\s\\#]/u.test(raw);
  if (!url || !hasAuthority || hasInvalidCharacter || url.port === '0') {
    throw new ConfigurationError(field, 'an HTTP URL without credentials or fragment');
  }
  const hasQuery = raw.includes('?');
  const allowsQuery = field === httpVariables.jwksUrl && url.protocol === 'https:';
  if (hasQuery && !allowsQuery) {
    throw new ConfigurationError(field, 'a URL without a query');
  }
  const isLoopback = loopbackHosts.has(url.hostname);
  if (url.protocol !== 'https:' && !isLoopback) {
    throw new ConfigurationError(field, 'HTTPS or a loopback HTTP URL');
  }
  // Resource and issuer identifiers are compared literally, not rewritten to URL serialization.
  return raw;
}

/** Validate all HTTP settings before either listener can acquire its port. */
export function readHttpConfiguration(env: NodeJS.ProcessEnv): HttpConfiguration {
  const {
    allowedHosts,
    allowedOrigins,
    healthPort,
    issuer,
    jwksUrl,
    mcpPort,
    ownerSubject,
    resource,
    scope,
  } = httpVariables;
  const mcp = readPort(env, mcpPort);
  const health = readPort(env, healthPort);
  if (health === mcp) throw new ConfigurationError(healthPort, 'different from the HTTP port');

  const resourceUrl = readHttpUrl(env, resource);
  if (!/^https?:\/\/[^/]+\/mcp$/u.test(resourceUrl)) {
    throw new ConfigurationError(resource, 'a URL with path /mcp');
  }
  const requiredScope = readRequired(env, scope);
  if (!/^[\x21\x23-\x5B\x5D-\x7E]+$/u.test(requiredScope)) {
    throw new ConfigurationError(scope, 'a single OAuth scope token');
  }

  return {
    mcpPort: mcp,
    healthPort: health,
    allowedHosts: readList(env, allowedHosts, isHost).map((value) => value.toLowerCase()),
    allowedOrigins: readList(env, allowedOrigins, isOrigin),
    resource: resourceUrl,
    issuer: readHttpUrl(env, issuer),
    jwksUrl: readHttpUrl(env, jwksUrl),
    scope: requiredScope,
    ownerSubject: readRequired(env, ownerSubject),
    databasePath: readDatabasePath(env),
  };
}
