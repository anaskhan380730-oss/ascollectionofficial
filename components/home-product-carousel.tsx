'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ProductCard } from '@/components/product-card';
import type { StorefrontProduct } from '@/lib/storefront-types';

export function HomeProductCarousel({ products }: { products: StorefrontProduct[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollBack, setCanScrollBack] = useState(false);
  const [canScrollForward, setCanScrollForward] = useState(false);

  const updateScrollState = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setCanScrollBack(track.scrollLeft > 1);
    setCanScrollForward(track.scrollLeft + track.clientWidth < track.scrollWidth - 1);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    updateScrollState();
    track.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState);
    return () => {
      track.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
    };
  }, [products.length, updateScrollState]);

  function move(direction: -1 | 1) {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * track.clientWidth, behavior: 'smooth' });
  }

  if (!products.length) return <div className="empty-state"><h3>A considered collection is on its way.</h3><p>Products will appear here once the collection is ready.</p></div>;

  return <>
    <div className="home-product-controls" role="group" aria-label="Browse products">
      <button type="button" aria-label="Previous products" onClick={() => move(-1)} disabled={!canScrollBack}>
        <ArrowLeft size={16}/>
      </button>
      <button type="button" aria-label="Next products" onClick={() => move(1)} disabled={!canScrollForward}>
        <ArrowRight size={16}/>
      </button>
    </div>
    <div className="home-product-track" ref={trackRef}>
      {products.map(product => <ProductCard key={product.id} product={product}/>)}
    </div>
  </>;
}
