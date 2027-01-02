export interface HttpConfiguration {
  readonly mcpPort: number;
  readonly healthPort: number;
  readonly allowedHosts: readonly string[];
  readonly allowedOrigins: readonly string[];
  readonly resource: string;
  readonly issuer: string;
  readonly jwksUrl: string;
  readonly scope: string;
  readonly ownerSubject: string;
  readonly databasePath: string;
}
