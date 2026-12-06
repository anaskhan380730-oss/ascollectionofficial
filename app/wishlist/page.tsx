import { notFound } from 'next/navigation';

export default function WishlistRemoved() {
  notFound();
}
import type { Metadata } from 'next';
import { privateMetadata } from '@/lib/seo';
export const metadata: Metadata = privateMetadata('Wishlist');
