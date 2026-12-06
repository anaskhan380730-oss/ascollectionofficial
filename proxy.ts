import { NextResponse, type NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const acceptsMarkdown = (request.headers.get('accept') || '')
    .split(',')
    .some(type => type.trim().split(';', 1)[0].toLowerCase() === 'text/markdown');

  if (request.nextUrl.pathname === '/' && acceptsMarkdown) {
    return NextResponse.rewrite(new URL('/markdown', request.url));
  }

  return NextResponse.next();
}

export const config = { matcher: '/' };
