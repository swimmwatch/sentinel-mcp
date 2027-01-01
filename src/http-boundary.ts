import type { RequestListener } from 'node:http';
import {
  bearerAuthChallengeResponse,
  getOAuthProtectedResourceMetadataUrl,
  OAuthError,
  OAuthErrorCode,
} from '@modelcontextprotocol/server';
import type { HttpConfiguration } from '#src/configuration';

function allowsOrigin(origins: readonly string[] | undefined, allowedOrigins: readonly string[]): boolean {
  if (origins === undefined) return true;
  const [origin] = origins;
  const allowed = origin !== undefined && allowedOrigins.includes(origin);
  return origins.length === 1 && allowed;
}

/** Prepare discovery and the closed MCP route for the configured listener. */
export function createHttpBoundary(configuration: HttpConfiguration): RequestListener {
  const { allowedHosts, allowedOrigins, issuer, resource, scope } = configuration;
  const resourceUrl = new URL(resource);
  const metadataUrl = getOAuthProtectedResourceMetadataUrl(resourceUrl);
  const metadataPath = new URL(metadataUrl).pathname;
  // The SDK document builder requires provider endpoints that a resource server does not configure.
  const requiredScopes = [scope];
  const metadata = JSON.stringify({
    resource,
    authorization_servers: [issuer],
    scopes_supported: requiredScopes,
  });
  const refusal = new OAuthError(OAuthErrorCode.InvalidToken, 'Bearer credentials required');
  const challenge = bearerAuthChallengeResponse(refusal, {
    requiredScopes,
    resourceMetadataUrl: metadataUrl,
  });
  const challengeHeaders = Object.fromEntries(challenge.headers);
  const challengeBody = JSON.stringify(refusal.toResponseObject());

  return (request, response) => {
    const { host: hosts, origin: origins } = request.headersDistinct;
    const host = hosts?.[0]?.toLowerCase();
    if (hosts?.length !== 1 || host === undefined || !allowedHosts.includes(host)) {
      response.writeHead(404).end();
      return;
    }
    if (!allowsOrigin(origins, allowedOrigins)) {
      response.writeHead(403).end();
      return;
    }

    const [path] = request.url?.split('?', 1) ?? [];
    if (path === metadataPath && request.method === 'GET') {
      response.writeHead(200, { 'content-type': 'application/json' }).end(metadata);
      return;
    }
    if (path === resourceUrl.pathname) {
      // shortcut: always refuse MCP until ticket 03 wires the owner gate.
      response.writeHead(challenge.status, challengeHeaders).end(challengeBody);
      return;
    }
    response.writeHead(404).end();
  };
}
