/**
 * Which browser origins may call the API and the match socket.
 *
 * - Outside production every origin is allowed (local development).
 * - In production only the origins listed in CORS_ORIGINS (comma separated) are allowed.
 *   A "*" entry is ignored on purpose.
 * - Requests with no Origin header (curl, mobile apps, server to server) are not browser
 *   cross-site requests, so they are not blocked here.
 */
export function parseOrigins(value?: string): string[] {
  return (value ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function isOriginAllowed(
  origin: string | undefined,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (!origin) return true;
  if (env.NODE_ENV !== 'production') return true;
  return parseOrigins(env.CORS_ORIGINS).includes(origin);
}

/** Origin callback usable by both Fastify CORS and Socket.IO. Read at request time. */
export function corsOrigin(
  origin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void,
): void {
  callback(null, isOriginAllowed(origin));
}

/** Stops the server from starting in production with an unsafe or missing CORS setup. */
export function assertProductionConfig(env: NodeJS.ProcessEnv = process.env): void {
  if (env.NODE_ENV !== 'production') return;
  const origins = parseOrigins(env.CORS_ORIGINS);
  if (origins.length === 0) {
    throw new Error('CORS_ORIGINS must list the web app address(es) in production, for example https://squadup.example.com');
  }
  if (origins.includes('*')) {
    throw new Error('CORS_ORIGINS must not contain * in production. List the exact web app origins.');
  }
}
