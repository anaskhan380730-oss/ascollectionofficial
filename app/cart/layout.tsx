import type { Metadata } from 'next';
import { privateMetadata } from '@/lib/seo';

export const metadata: Metadata = privateMetadata('Cart');

export default function CartLayout({ children }: { children: React.ReactNode }) {
  return children;
}
