# Security boundaries

The [current build](README.md) serves MCP over stdio without tools and executes no scripts. Do not submit or execute untrusted scripts. Test workers, temporary directories and a filtered environment are not security sandboxes.

## Review criteria for future changes

| Boundary        | Evidence to require                                                                                                                                               |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inputs and time | Replay fixed observations with explicit time and state; verify the same decision and event sequence.                                                              |
| Execution       | Demonstrate that host credentials, unrelated files, network access and other runs are not implicitly available. Fail closed if required isolation is unavailable. |
| Lifecycle       | Test cancellation, timeout, excessive output and cleanup of owned resources on success and failure. Do not terminate unrelated processes.                         |
| Events to Dot   | Reject malformed or oversized output before delivery. Treat text as data, never agent instructions. Do not mix diagnostics with protocol output.                  |
| Diagnostics     | Use synthetic inputs. Inspect both streams and test reports for accidental disclosure before sharing.                                                             |

[MCP server rules](docs/engineering/mcp-server.md) turn the lifecycle and transport rows into test scenarios. Until an isolation decision exists, [lint rejects code execution in the host](docs/engineering/imports.md#no-code-execution-in-the-host).

These are review criteria, not claims about implemented protections or a choice of isolation technology.

## Reporting

Report a vulnerability privately through [GitHub](https://github.com/swimmwatch/sentinel-mcp/security/advisories/new). Name the affected revision, platform and impact, and add a minimal sanitized reproduction. Do not open a public issue for it. Keep credentials, raw event payloads and private logs out of issues and public discussions.
