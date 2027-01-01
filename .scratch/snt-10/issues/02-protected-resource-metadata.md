# 02: Discover metadata at the HTTP boundary

**What to build:** A local client with acceptable headers can discover the configured OAuth protected resource without a token and receives a bearer challenge pointing to the same metadata. Other headers cannot initiate work, and `/mcp` is still closed to dispatch until the owner gate is wired.

**Blocked by:** [01: Start and inspect local HTTP](01-local-http-health.md) — requires its configured listener and startup boundary.

**Group:** G2

**Status:** resolved

**Requirements:** SNT-10-02 and SNT-10-04 (header checks and pre-body refusal).

**Inputs:** [Spec metadata and header contract](../spec.md#L39-L41); [design transport and sign-in](../../../docs/technical-design.md#L41-L52); [Streamable HTTP scenarios](../../../docs/engineering/mcp-server.md#L28-L37); 01's validated configuration and listener ownership.

**Expected write scope:** new `src/http-boundary.ts`, `src/http.ts` (mount the boundary on the MCP listener only), and new `tests/integration/http-metadata.test.ts`. Keep header checks, protected-resource routing and the challenge location together. Reuse the installed SDK metadata and bearer challenge helpers; do not add dependencies or open a token issuance or sign-in endpoint. Do not modify the command or configuration owner from 01.

**Test seam:** The [existing command seam](../../../tests/integration/command.test.ts#L8-L34) and ordinary requests to its loopback HTTP listener. Withhold an ordinary request body and observe refusal before sending it. Repeat the invalid-header case with a valid synthetic owner token in 03, once the actual gate exists.

- [x] Repeated token-free requests for the standard path-aware protected-resource metadata return the configured resource identity, issuer reference and scope. No request or forwarded header supplies those values.
- [x] A token-free `/mcp` request does not dispatch; its standard bearer challenge advertises the same stable metadata location. Metadata does not serve sign-in, mint tokens, proxy provider configuration or expose the health routes.
- [x] Missing or unacceptable `Host` and malformed or unacceptable supplied origins are refused before body access or any reservation, on the MCP listener including the metadata route. An allowed host with an allowed or omitted origin reaches the appropriate route; omitted origin never grants MCP access.

## G2 evidence

Current `main`: `8c85033924ce5923e2a37439d02c478fdf17680d` (SNT-5 preserved unchanged). Initial integration: `8f890af9c0a5df2057160615ab9fc49b8794ff0d`. Corrected and tested product revision: `ac70806dcf39c556c90100c6241a80c9541ecd22`.

- The [boundary](../../../src/http-boundary.ts) mounts only on the MCP listener. Repeated token-free discovery served only the configured resource, authorization-server reference and scope. A token-free `/mcp` request received `401` with an empty body and a minimal Bearer challenge pointing to the same SDK-derived metadata URL. The installed SDK's full metadata builder requires provider endpoints not present in the approved configuration, and its 401 challenge helper always adds an OAuth error; G2 used the SDK URL helper, the three approved metadata fields and an error-free challenge. No provider request, sign-in or token generation, body read, reservation or MCP dispatch occurred.
- The [synthetic fixture](../../../tests/integration/http-metadata.test.ts#L36-L61) used two owned OS-selected loopback ports, reserved test origins and URL strings, scope `sentinel:read`, and subject `synthetic-owner`. [Tests](../../../tests/integration/http-metadata.test.ts#L132-L261) used repeated metadata GETs, the existing discovery POST fixture without authorization, unacceptable direct headers with header-only requests, and ordinary HTTP continuation requests with the body withheld. Header refusals arrived without `100 Continue`; forwarded values did not make a refused request pass or change the advertised resource. G1 liveness, readiness `503`, listener separation and stdio regression checks passed unchanged.
- Implementer: 51 targeted tests passed after correction. The initial TDD and static failures and the continuation/challenge red-to-green receipts were retained. Both independent offline `npm run check` runs passed on the updated base: 216 then 219 unit/integration tests, and 8 distribution tests each. Git diff and commit checks passed. G2 changes no dependency or workflow relative to current `main`; the conditional security and workflow checks did not apply.
- Both original reviewers rechecked the combined correction. Standards closed the Major on early continuation and Minor on cancellable test reservation. The optional shared-fixture duplication remains Minor and outside the agreed write scope. Spec closed both Minor findings. There are no open Critical or Major findings. The fixture timeout branch was inspected, not forced. Owner-token behavior, request limits, installed HTTP product behavior and the G1 pending-bind deadline remain unproven here.
- Owned processes and sockets ended, ports were reusable, and the sanitized evidence was preserved with hash verification. No work on G3–G4 began.
