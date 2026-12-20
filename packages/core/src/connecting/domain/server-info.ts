/** What a Magnest server says about itself (`GET /api/v1/server/info`). */
export interface ServerInfo {
  readonly apiVersion: string;
  readonly serverVersion: string;
  readonly installationType: 'home' | 'public';
}
