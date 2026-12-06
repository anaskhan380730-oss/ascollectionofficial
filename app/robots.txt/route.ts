import { absoluteUrl } from '@/lib/seo';

export function GET() {
  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /account',
    'Disallow: /cart',
    'Disallow: /wishlist',
    'Disallow: /search',
    'Disallow: /payment',
    'Disallow: /api/',
    'Content-Signal: search=yes, ai-train=no',
    `Sitemap: ${absoluteUrl('/sitemap.xml')}`,
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
