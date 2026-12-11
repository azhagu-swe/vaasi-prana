/**
 * Resolves root-relative public asset paths for both local dev and
 * GitHub Pages subpath deployments (`NEXT_PUBLIC_BASE_PATH`).
 */
export function getAssetPath(path: string): string {
  const isProd = process.env.NODE_ENV === 'production';
  const repoName = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/^\/+|\/+$/g, '');
  const prefix = isProd && repoName ? `/${repoName}` : '';
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${prefix}${normalizedPath}`;
}
