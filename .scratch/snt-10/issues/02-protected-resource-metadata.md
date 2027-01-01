# 02: Discover metadata at the HTTP boundary

**What to build:** A local client with acceptable headers can discover the configured OAuth protected resource without a token and receives a bearer challenge pointing to the same metadata. Other headers cannot initiate work, and `/mcp` is still closed to dispatch until the owner gate is wired.

**Blocked by:** [01: Start and inspect local HTTP](01-local-http-health.md) — requires its configured listener and startup boundary.

**Group:** G2

**Status:** ready-for-agent

**Requirements:** SNT-10-02 and SNT-10-04 (header checks and pre-body refusal).

**Inputs:** [Spec metadata and header contract](../spec.md#L39-L41); [design transport and sign-in](../../../docs/technical-design.md#L41-L52); [Streamable HTTP scenarios](../../../docs/engineering/mcp-server.md#L28-L37); 01's validated configuration and listener ownership.

**Expected write scope:** new `src/http-boundary.ts`, `src/http.ts` (mount the boundary on the MCP listener only), and new `tests/integration/http-metadata.test.ts`. Keep header checks, protected-resource routing and the challenge location together. Reuse the installed SDK metadata and bearer challenge helpers; do not add dependencies or open a token issuance or sign-in endpoint. Do not modify the command or configuration owner from 01.

**Test seam:** The [existing command seam](../../../tests/integration/command.test.ts#L8-L34) and ordinary requests to its loopback HTTP listener. Withhold an ordinary request body and observe refusal before sending it. Repeat the invalid-header case with a valid synthetic owner token in 03, once the actual gate exists.

- [ ] Repeated token-free requests for the standard path-aware protected-resource metadata return the configured resource identity, issuer reference and scope. No request or forwarded header supplies those values.
- [ ] A token-free `/mcp` request does not dispatch; its standard bearer challenge advertises the same stable metadata location. Metadata does not serve sign-in, mint tokens, proxy provider configuration or expose the health routes.
- [ ] Missing or unacceptable `Host` and malformed or unacceptable supplied origins are refused before body access or any reservation, on the MCP listener including the metadata route. An allowed host with an allowed or omitted origin reaches the appropriate route; omitted origin never grants MCP access.
