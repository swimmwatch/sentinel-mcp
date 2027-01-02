import type { IncomingMessage, RequestListener, ServerResponse } from 'node:http';
import { getOAuthProtectedResourceMetadataUrl } from '@modelcontextprotocol/server';
import type { HttpConfiguration } from '#src/mcp/http/settings';

export type HttpMcpDispatch = (
  request: IncomingMessage,
  response: ServerResponse,
  challenge: string,
) => Promise<void>;

const maxActiveRequests = 16;

function allowsOrigin(origins: readonly string[] | undefined, allowedOrigins: readonly string[]): boolean {
  if (origins === undefined) return true;

  const [origin] = origins;
  const allowed = origin !== undefined && allowedOrigins.includes(origin);

  return origins.length === 1 && allowed;
}

function waitForResponse(response: ServerResponse): Promise<void> {
  if (response.destroyed || response.writableFinished) return Promise.resolve();

  return new Promise((resolve) => {
    const onEnd = () => {
      response.off('finish', onEnd);
      response.off('close', onEnd);
      resolve();
    };
    response.once('finish', onEnd);
    response.once('close', onEnd);
  });
}

/** Serve metadata and route MCP only after the configured header checks. */
export function createHttpBoundary(
  configuration: HttpConfiguration,
  dispatch: HttpMcpDispatch,
  isReady: () => boolean,
): RequestListener {
  const { allowedHosts, allowedOrigins, issuer, resource, scope } = configuration;
  const resourceUrl = new URL(resource);
  const metadataUrl = getOAuthProtectedResourceMetadataUrl(resourceUrl);
  const metadataPath = new URL(metadataUrl).pathname;
  // The SDK document builder requires provider endpoints that a resource server does not configure.
  const metadata = JSON.stringify({
    resource,
    authorization_servers: [issuer],
    scopes_supported: [scope],
  });
  // The SDK challenge helper always adds an OAuth error to its 401 response.
  const quotedMetadataUrl = metadataUrl.replaceAll(/[\\"]/gu, String.raw`\$&`);
  const challenge = `Bearer resource_metadata="${quotedMetadataUrl}"`;
  let activeRequests = 0;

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
      if (!isReady() || activeRequests >= maxActiveRequests) {
        response.writeHead(503, { connection: 'close' }).end();

        return;
      }

      activeRequests += 1;
      const ended = waitForResponse(response);
      const dispatched = dispatch(request, response, challenge).catch(() => {
        response.destroy();
      });
      // Neither ending the response nor settling the dispatch alone proves the exchange has ended.
      void Promise.allSettled([ended, dispatched]).finally(() => {
        activeRequests -= 1;
      });

      return;
    }

    response.writeHead(404).end();
  };
}
