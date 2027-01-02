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
] as const;

export const currentVersion = 2;

type SchemaRow = Readonly<Record<string, unknown>>;
type Query = (sql: string) => readonly SchemaRow[];

const subscriptionIndex = (number: number) => ({
  type: 'index',
  name: `sqlite_autoindex_subscriptions_${String(number)}`,
  tbl_name: 'subscriptions',
  sql: null,
});
const versionOne = [
  subscriptionIndex(1),
  subscriptionIndex(2),
  { type: 'table', name: 'subscriptions', tbl_name: 'subscriptions', sql: subscriptions },
];
const versionTwo = [
  ...versionOne.slice(0, 2),
  { type: 'table', name: 'subscription_state', tbl_name: 'subscription_state', sql: subscriptionState },
  ...versionOne.slice(2),
];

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

export function supportedVersion(query: Query): 1 | 2 | undefined {
  const identity = query('PRAGMA main.application_id')[0]?.application_id;
  const version = query('PRAGMA main.user_version')[0]?.user_version;
  const encoding = query('PRAGMA main.encoding')[0]?.encoding;
  if (identity !== applicationId || encoding !== 'UTF-8') return undefined;

  if (version !== 1 && version !== currentVersion) return undefined;

  const expected = version === 1 ? versionOne : versionTwo;
  if (!schemaMatches(query, expected)) return undefined;

  const integrity = query('PRAGMA main.integrity_check(1)')[0]?.integrity_check;
  if (integrity !== 'ok') return undefined;

  if (version === currentVersion && !stateMatches(query)) return undefined;

  return version;
}
