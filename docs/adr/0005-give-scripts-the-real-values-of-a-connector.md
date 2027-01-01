# Give scripts the real values of a connector

A connector only holds data that a scenario needs: freely declared fields with type and description, some of them secret. The owner wants full freedom in what a scenario does. So a scenario may use these values for any site, address, method and program, and a command gets the real value of a secret when it starts. Nothing but the private networks of the machine is closed. The server takes care that a secret does not appear in answers, events and logs by mistake, and it does not promise more.

## Considered Options

- **Bind each secret to a list of addresses and show scripts only a label,** which a gateway replaces when a request leaves. Our earlier draft. It keeps a misled agent from sending a key or private data to a foreign site. The owner refused the list, because a connector is only a store of data. Without the list a label protects nothing, because the gateway would put the key in for every site. It would also need a certificate authority of our own, and programs such as SSH or a signer for AWS would need an exception.
- **Support each system with code of our own.** Safe and comfortable for GitHub, useless for the next system.
- **Use the passwords saved in ChatGPT.** They are made for signing in to websites in the browser of ChatGPT. No documented way hands them to an MCP server.

## Consequences

- If a foreign text misleads Dot, a scenario can send private data or a key to any site. The server does not prevent it. A key should be able to do little, and one that is no longer needed is deleted with its connector.
- Every program works without special settings, and the network needs no proxy.
- The owner enters secrets on a page behind a temporary link. This needs a public name for the page. Dot can enter a secret too, and then ChatGPT knows it.
- Secrets are read by name through one interface with one implementation, which reads files. This is intended, so that a store such as HashiCorp Vault can follow without changing connectors or scenarios.
