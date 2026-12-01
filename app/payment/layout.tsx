import type { Metadata } from 'next';
import { privateMetadata } from '@/lib/seo';

export const metadata: Metadata = privateMetadata('Payment');

export default function PaymentLayout({ children }: { children: React.ReactNode }) {
  return children;
}
