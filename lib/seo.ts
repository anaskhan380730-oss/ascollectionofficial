import type { Metadata } from 'next';

export const SITE_NAME = 'AS Collection';

const FALLBACK_ORIGIN = 'http://localhost:3000';

export function siteOrigin() {
  const raw = process.env.APP_URL?.trim();
  if (!raw) return FALLBACK_ORIGIN;
  try {
    return new URL(raw).origin;
  } catch {
    return FALLBACK_ORIGIN;
  }
}

export function absoluteUrl(path: string) {
  if (/^https?:\/\//i.test(path)) return path;
  const pathname = path.startsWith('/') ? path : `/${path}`;
  return new URL(pathname, siteOrigin()).toString();
}

export function metaDescription(text: string | null | undefined, fallback: string) {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim();
  const value = clean || fallback;
  return value.length > 160 ? `${value.slice(0, 157).trimEnd()}...` : value;
}

export function jsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function privateMetadata(title: string): Metadata {
  return {
    title,
    robots: { index: false, follow: false },
  };
}
