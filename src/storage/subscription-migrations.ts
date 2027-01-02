const applicationId = 0x534e544c; // SNTL

const subscriptions = `CREATE TABLE subscriptions (
  id TEXT NOT NULL PRIMARY KEY,
  principal TEXT NOT NULL,
  name TEXT NOT NULL,
  arguments_json TEXT NOT NULL CHECK (json_valid(arguments_json) AND json_type(arguments_json) = 'object'),
  url TEXT NOT NULL,
  secret TEXT NOT NULL,
  previous_secret TEXT,
  previous_secret_expires_at INTEGER CHECK (previous_secret_expires_at BETWEEN 0 AND 9007199254740991),
  expires_at INTEGER NOT NULL CHECK (expires_at BETWEEN created_at AND 9007199254740991),
  created_at INTEGER NOT NULL CHECK (created_at BETWEEN 0 AND 9007199254740991),
  generation INTEGER NOT NULL UNIQUE CHECK (generation BETWEEN 1 AND 9007199254740991),
  CHECK ((previous_secret IS NULL) = (previous_secret_expires_at IS NULL))
) STRICT`;

const subscriptionState = `CREATE TABLE subscription_state (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  last_generation INTEGER NOT NULL CHECK (last_generation BETWEEN 0 AND 9007199254740991),
  access_revoked_at_sec INTEGER CHECK (access_revoked_at_sec BETWEEN 0 AND 9007199254740991)
) STRICT`;

const eventState = `CREATE TABLE event_state (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  installation_id TEXT NOT NULL CHECK (length(installation_id) = 32 AND octet_length(installation_id) = 32
    AND installation_id NOT GLOB '*[^0-9a-f]*'),
  last_sequence INTEGER NOT NULL CHECK (last_sequence BETWEEN 0 AND 9007199254740991),
  last_recorded_at_ms INTEGER CHECK (last_recorded_at_ms BETWEEN 0 AND 9007199254740991),
  CHECK ((last_sequence = 0) = (last_recorded_at_ms IS NULL))
) STRICT`;

const events = `CREATE TABLE events (
  event_id TEXT NOT NULL PRIMARY KEY,
  name TEXT NOT NULL CHECK (name = 'server.test'),
  occurred_at_ms INTEGER NOT NULL CHECK (occurred_at_ms BETWEEN 0 AND 9007199254740991),
  body TEXT NOT NULL CHECK (octet_length(body) BETWEEN 1 AND 262144 AND json_valid(body) AND json_type(body) = 'object')
) STRICT`;

// First attempts outlive the selected subscription lifetime. Only the Event is a foreign key.
const firstAttempts = `CREATE TABLE first_attempts (
  event_id TEXT NOT NULL REFERENCES events (event_id),
  subscription_id TEXT NOT NULL,
  subscription_generation INTEGER NOT NULL CHECK (subscription_generation BETWEEN 1 AND 9007199254740991),
  state TEXT NOT NULL CHECK (state IN ('unstarted', 'indeterminate', 'completed')),
  PRIMARY KEY (event_id, subscription_generation)
) STRICT`;

export const migrations = [
  {
    version: 1,
    sql: `PRAGMA application_id = ${String(applicationId)}; ${subscriptions};`,
  },
  {
    version: 2,
    sql: `${subscriptionState};
      INSERT INTO subscription_state (singleton, last_generation)
      SELECT 1, coalesce(max(generation), 0) FROM subscriptions;`,
  },
  {
    version: 3,
    sql: `${eventState}; ${events}; ${firstAttempts};
      INSERT INTO event_state (singleton, installation_id, last_sequence)
      VALUES (1, lower(hex(randomblob(16))), 0);`,
  },
] as const;

export const currentVersion = 3;
export type SupportedVersion = (typeof migrations)[number]['version'];

type SchemaRow = Readonly<Record<string, unknown>>;
type Query = (sql: string) => readonly SchemaRow[];

const autoIndex = (table: string, number: number) => ({
  type: 'index',
  name: `sqlite_autoindex_${table}_${String(number)}`,
  tbl_name: table,
  sql: null,
});
const versionOne = [
  autoIndex('subscriptions', 1),
  autoIndex('subscriptions', 2),
  { type: 'table', name: 'subscriptions', tbl_name: 'subscriptions', sql: subscriptions },
];
const versionTwo = [
  ...versionOne.slice(0, 2),
  { type: 'table', name: 'subscription_state', tbl_name: 'subscription_state', sql: subscriptionState },
  ...versionOne.slice(2),
];
const versionThree = [
  { type: 'table', name: 'event_state', tbl_name: 'event_state', sql: eventState },
  { type: 'table', name: 'events', tbl_name: 'events', sql: events },
  { type: 'table', name: 'first_attempts', tbl_name: 'first_attempts', sql: firstAttempts },
  autoIndex('events', 1),
  autoIndex('first_attempts', 1),
  ...versionTwo,
];
const schemas = { 1: versionOne, 2: versionTwo, 3: versionThree } satisfies Record<
  SupportedVersion,
  readonly SchemaRow[]
>;

function schemaMatches(query: Query, expected: readonly SchemaRow[]): boolean {
  const actual = query('SELECT type, name, tbl_name, sql FROM main.sqlite_schema ORDER BY name');

  return (
    actual.length === expected.length &&
    expected.every((object, index) => {
      const persisted = actual[index];
      if (!persisted) return false;

      return Object.entries(object).every(([key, value]) => persisted[key] === value);
    })
  );
}

function stateMatches(query: Query): boolean {
  const rows = query(`SELECT singleton, last_generation >=
    (SELECT coalesce(max(generation), 0) FROM subscriptions) AS preserves_generations
    FROM subscription_state`);
  const state = rows[0];

  return rows.length === 1 && state?.singleton === 1 && state.preserves_generations === 1;
}

function eventStateMatches(query: Query): boolean {
  const states = query(`SELECT singleton FROM event_state
    WHERE last_sequence > 0 OR NOT EXISTS (SELECT 1 FROM events)`);
  const [state] = states;
  if (states.length !== 1 || state?.singleton !== 1) return false;

  return query('PRAGMA main.foreign_key_check').length === 0;
}

function ownedVersion(query: Query): SupportedVersion | undefined {
  const identity = query('PRAGMA main.application_id')[0]?.application_id;
  const version = query('PRAGMA main.user_version')[0]?.user_version;
  const encoding = query('PRAGMA main.encoding')[0]?.encoding;
  if (identity !== applicationId || encoding !== 'UTF-8') return undefined;

  return version === 1 || version === 2 || version === 3 ? version : undefined;
}

export function supportedVersion(query: Query): SupportedVersion | undefined {
  const version = ownedVersion(query);
  if (version === undefined || !schemaMatches(query, schemas[version])) return undefined;

  const integrity = query('PRAGMA main.integrity_check(1)')[0]?.integrity_check;
  if (integrity !== 'ok') return undefined;

  if (version >= 2 && !stateMatches(query)) return undefined;

  if (version >= 3 && !eventStateMatches(query)) return undefined;

  return version;
}
