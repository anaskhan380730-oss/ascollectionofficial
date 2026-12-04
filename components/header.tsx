'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Search, ShoppingBag, Menu, X } from 'lucide-react';
import { useCart } from './cart-context';
import { useCurrency } from './currency-provider';
import type { DisplayCurrency } from '@/lib/money';

const links = [
  ['Home', '/'],
  ['Shop', '/shop'],
  ['Trousers', 'trousers'],
  ['Festive Shalwar', 'festive-shalwar'],
  ['Ladies Kurtis', 'ladies-kurtis'],
  ['Kurti & Pajama Sets', 'kurti-pajama-sets'],
  ['Kids Collection', 'kids-collection'],
  ['New Arrivals', 'new-arrivals'],
  ['Offers', 'offers'],
  ['Wholesale', '/wholesale'],
  ['About', '/about'],
  ['Contact', '/contact'],
];

function hrefFor(slug: string) {
  if (slug.startsWith('/')) return slug;
  if (slug === 'new-arrivals' || slug === 'offers') return `/collections/${slug}`;
  return `/collections/${slug}`;
}

export function Header() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState('');
  const [kidsCollectionEnabled, setKidsCollectionEnabled] = useState(false);
  const { items } = useCart();
  const { currency, setCurrency } = useCurrency();
  const pathname = usePathname();

  useEffect(() => {
    let active = true;
    const loadCategories = () => fetch('/api/categories', { cache: 'no-store' })
      .then(response => response.ok ? response.json() : [])
      .then((categories: { slug: string }[]) => {
        if (active) setKidsCollectionEnabled(categories.some(category => category.slug === 'kids-collection'));
      })
      .catch(() => { if (active) setKidsCollectionEnabled(false); });
    const refresh = () => { void loadCategories(); };
    refresh();
    window.addEventListener('as-categories-changed', refresh);
    return () => { active = false; window.removeEventListener('as-categories-changed', refresh); };
  }, [pathname]);

  const visibleLinks = links.filter(([, slug]) => slug !== 'kids-collection' || kidsCollectionEnabled);

  return <>
    <div className="announcement">Thoughtful Pakistani fashion, made for every occasion</div>
    <header className="site-header">
      <button className="icon-button mobile-only" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button>
      <Link href="/" className="wordmark brand-lockup" aria-label="A.S Collection home"><span className="brand-initials">A.S</span><span className="brand-name">COLLECTION</span></Link>
      <nav className={open ? 'nav open' : 'nav'} aria-label="Main navigation">{visibleLinks.map(([label, slug]) => <Link key={slug} href={hrefFor(slug)} onClick={() => setOpen(false)}>{label}</Link>)}</nav>
      <div className="head-actions">
        <label className="currency-switch" aria-label="Choose display currency">
          <span className="currency-flag" aria-hidden="true">🇵🇰</span>
          <select aria-label="Display currency" value={currency} onChange={event => setCurrency(event.target.value as DisplayCurrency)}>
            <option value="PKR">PKR</option>
            <option value="USD">USD</option>
          </select>
          <span className="currency-chevron" aria-hidden="true">⌄</span>
        </label>
        <button className="icon-button" aria-label="Search" onClick={() => setSearch(!search)}><Search/></button>
        <Link href="/account" className="head-link">Orders</Link>
        <Link href="/cart" className="cart-link"><ShoppingBag size={19}/> <span>Bag ({items.reduce((sum, item) => sum + item.quantity, 0)})</span></Link>
      </div>
    </header>
    {search && <form action="/search" className="searchbar"><input name="q" autoFocus placeholder="Search designs, collections, categories…" value={query} onChange={event => setQuery(event.target.value)}/><button className="button dark">Search</button></form>}
  </>;
}
