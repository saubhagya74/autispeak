export interface RewrittenApiRequest {
  url?: string;
  query?: Record<string, string | string[] | undefined>;
}

export function restoreVercelApiPath(request: RewrittenApiRequest) {
  const route = request.query?.__vercel_path;
  if (typeof route !== 'string' && !Array.isArray(route)) return;

  const url = new URL(request.url ?? '/', 'http://vercel.local');
  const routePath = (Array.isArray(route) ? route : [route])
    .flatMap((segment) => segment.split('/'))
    .filter(Boolean)
    .join('/');
  url.searchParams.delete('__vercel_path');
  request.url = `/api/${routePath}${url.search}`;
}
