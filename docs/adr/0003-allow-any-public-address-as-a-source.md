# Allow any public address as a source

Dot may choose any public HTTPS address for a watcher. The owner prefers this to keeping a list of allowed sites, because a watcher should work as soon as he asks for it. Private networks stay closed by a check at the moment of connecting and by network rules outside of the process.

## Considered Options

- **A list of sites kept by the owner.** Recommended by the author. It would stop a misled agent from contacting an address of a stranger's choice, at the price of a manual step for every new site.

## Consequences

- A misled agent can put something from the conversation into an address, and one request is enough to give it away. Limits keep this small and visible. They do not prevent it.
- The checks against private addresses protect the machine and its other services. They are never relaxed for convenience. Limits of use protect against too many requests.
- The same holds for requests with the values of a [connector](0005-give-scripts-the-real-values-of-a-connector.md) and for commands.
