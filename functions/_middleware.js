/**
 * Link-only access gate for Cloudflare Pages.
 *
 * Configure OUTLINE_ACCESS_KEY as an encrypted Secret in both Production and
 * Preview environments. The value must be exactly 64 lowercase hex chars.
 * The secret is never included in the repository or client-side bundle.
 */
export async function onRequest(context) {
  const key = context.env.OUTLINE_ACCESS_KEY;
  const notFound = () => new Response('Not Found', {
    status: 404,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
      'Referrer-Policy': 'no-referrer',
    },
  });

  // Fail closed if the secret is missing or incorrectly configured.
  if (typeof key !== 'string' || !/^[a-f0-9]{64}$/.test(key)) {
    return new Response('Access key is not configured.', {
      status: 503,
      headers: {
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
        'Referrer-Policy': 'no-referrer',
      },
    });
  }

  const requestUrl = new URL(context.request.url);
  const protectedPath = `/t/${key}`;
  const canonicalPath = `${protectedPath}/`;

  // Do not expose the app or static files at the public root or other paths.
  if (requestUrl.pathname === protectedPath) {
    return Response.redirect(`${requestUrl.origin}${canonicalPath}${requestUrl.search}`, 308);
  }
  if (!requestUrl.pathname.startsWith(canonicalPath)) {
    return notFound();
  }

  if (context.request.method !== 'GET' && context.request.method !== 'HEAD') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' },
    });
  }

  // Strip the secret URL prefix internally. Vite's relative asset paths ensure
  // the browser requests assets under /t/<key>/ as well.
  const assetUrl = new URL(requestUrl);
  const relativePath = requestUrl.pathname.slice(protectedPath.length);
  // Pages' ASSETS binding expects the pretty path; '/' resolves to index.html.
  assetUrl.pathname = relativePath === '/' ? '/' : relativePath;

  const assetResponse = await context.env.ASSETS.fetch(new Request(assetUrl, context.request));
  const headers = new Headers(assetResponse.headers);
  headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  // The URL itself is a bearer credential; avoid storing it in browser/shared caches.
  headers.set('Cache-Control', 'private, no-store');

  return new Response(assetResponse.body, {
    status: assetResponse.status,
    statusText: assetResponse.statusText,
    headers,
  });
}
