import { expect, test } from 'vitest';
import { ConfigurationError, readConfiguration } from '@/configuration/read.js';
import { logLevels } from '@/diagnostics/logger.js';

test('uses info when the level is not set', () => {
  expect(readConfiguration({})).toEqual({ logLevel: 'info' });
});

test.each(logLevels)('accepts level %s', (logLevel) => {
  expect(readConfiguration({ SENTINEL_MCP_LOG_LEVEL: logLevel })).toEqual({ logLevel });
});

test.each(['', 'INFO', 'synthetic-secret'])('rejects %j and names only the field', (value) => {
  const read = () => readConfiguration({ SENTINEL_MCP_LOG_LEVEL: value });
  expect(read).toThrow(ConfigurationError);
  expect(read).toThrow('SENTINEL_MCP_LOG_LEVEL must be one of debug, info, warn, error');
});
