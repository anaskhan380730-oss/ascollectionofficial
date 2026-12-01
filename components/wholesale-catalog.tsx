'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { useCart } from '@/components/cart-context';
import { useCurrency } from '@/components/currency-provider';
import { getProductImages } from '@/lib/product-images';
import type { Category, Product, Variant } from '@/generated/prisma/client';
import { ColorSwatches } from '@/components/color-controls';

type WholesaleProduct = Product & { category: Category; variants: Variant[] };

type WholesaleSelection = {
  productId: string;
  variantId: string;
  name: string;
  slug: string;
  image: string;
  price: number;
  usdPriceCents?: number | null;
  wholesaleMinimum: number;
  quantity: number;
  color?: string;
  size?: string;
  fitting: 'STANDARD';
  purchaseType: 'WHOLESALE';
  stock: number;
};

function selectionKey(line: Pick<WholesaleSelection, 'productId' | 'variantId' | 'color' | 'size'>) {
  return JSON.stringify([line.productId, line.variantId, line.color, line.size]);
}

function WholesaleProduct({ product, wholesalePrice, wholesaleFallbackMinimum, reservedByVariant, onAddSelection }: {
  product: WholesaleProduct;
  wholesalePrice: number;
  wholesaleFallbackMinimum: number;
  reservedByVariant: Record<string, number>;
  onAddSelection: (line: WholesaleSelection) => string;
}) {
  const { formatPrice, wholesaleUsdPriceCents } = useCurrency();
  const colors: string[] = Array.isArray(product.colors) ? product.colors.filter((value): value is string => typeof value === 'string') : [];
  const sizes: string[] = Array.isArray(product.sizes) ? product.sizes.filter((value): value is string => typeof value === 'string') : [];
  const productWholesalePrice = product.wholesalePrice ?? wholesalePrice;
  const productMinimum = product.wholesaleMinimum ?? wholesaleFallbackMinimum;
  const productWholesaleUsdPriceCents = product.wholesalePriceUsdCents ?? wholesaleUsdPriceCents;
  const [color, setColor] = useState(colors[0] || product.variants.find(v => v.active)?.color || '');
  const [size, setSize] = useState(sizes[0] || product.variants.find(v => v.active)?.size || '');
  const [quantity, setQuantity] = useState(1);
  const [notice, setNotice] = useState('');
  const images = getProductImages(product);
  const selected = product.variants.find(variant => variant.active && variant.color === color && variant.size === size)
    || product.variants.find(variant => variant.active && variant.color === null && variant.size === null);
  const stock = selected?.stock || 0;
  const reserved = selected?.id ? reservedByVariant[selected.id] || 0 : 0;
  const available = Math.max(0, stock - reserved);

  function addSelection() {
    if (!selected || quantity < 1 || quantity > available) return;
    const result = onAddSelection({
      productId: product.id,
      variantId: selected.id,
      name: product.name,
      slug: product.slug,
      image: images[0] || '',
      price: productWholesalePrice,
      usdPriceCents: productWholesaleUsdPriceCents,
      wholesaleMinimum: productMinimum,
      quantity,
      color: color || undefined,
      size: size || undefined,
      fitting: 'STANDARD',
      purchaseType: 'WHOLESALE',
      stock,
    });
    setNotice(result);
    if (!result.startsWith('Only')) setQuantity(1);
  }

  return <article className="wholesale-card">
    <Link className="wholesale-image" href={`/product/${product.slug}`}>{images[0] ? <Image src={images[0]} alt={product.name} width={800} height={1000} unoptimized/> : <div className="image-placeholder"><span>AS COLLECTION</span></div>}</Link>
    <div className="wholesale-card-copy"><div className="wholesale-product-heading"><h2>{product.name}</h2><strong>{formatPrice(productWholesalePrice, productWholesaleUsdPriceCents)} <small>/ piece</small></strong></div>
      <p className="wholesale-stock">Minimum order for this product: {productMinimum} pieces. {available > 0 ? `${available} available in selected option${reserved ? ` · ${reserved} already selected` : ''}` : 'No additional stock in this option'}</p>
      {colors.length > 0 && <fieldset className="color-choice-field"><legend>Colour <span>{color.split('|')[0]}</span></legend><ColorSwatches colors={colors} selected={color} onSelect={value => { setColor(value); setNotice(''); }}/></fieldset>}
      {sizes.length > 0 && <label className="field-label">Size<select value={size} onChange={event => { setSize(event.target.value); setNotice(''); }}>{sizes.map(value => <option key={value}>{value}</option>)}</select></label>}
      <label className="field-label">Quantity<input type="number" min="1" max={Math.max(available, 1)} value={quantity} onChange={event => { setQuantity(Math.max(1, Math.min(10000, Number(event.target.value) || 1))); setNotice(''); }}/></label>
      <button className="button dark wide" type="button" onClick={addSelection} disabled={!selected || available < quantity}>Select pieces · {formatPrice(productWholesalePrice * quantity, productWholesaleUsdPriceCents == null ? null : productWholesaleUsdPriceCents * quantity)}</button>
      {notice && <p className={notice.startsWith('Only') ? 'error-note' : 'success-note'} role="status">{notice}</p>}
    </div>
  </article>;
}

export function WholesaleCatalog({ products, wholesalePrice, wholesaleMinimum }: { products: WholesaleProduct[]; wholesalePrice: number; wholesaleMinimum: number }) {
  const router = useRouter();
  const { items, add } = useCart();
  const [selections, setSelections] = useState<WholesaleSelection[]>([]);
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const currentWholesalePieces = items.filter(item => item.purchaseType === 'WHOLESALE').reduce((sum, item) => sum + item.quantity, 0);
  const selectedPieces = selections.reduce((sum, item) => sum + item.quantity, 0);
  const totalPieces = currentWholesalePieces + selectedPieces;
  const productRequirements = new Map<string, { name: string; minimum: number; quantity: number }>();
  for (const item of [...items.filter(item => item.purchaseType === 'WHOLESALE'), ...selections]) {
    const current = productRequirements.get(item.productId);
    productRequirements.set(item.productId, {
      name: item.name,
      minimum: item.wholesaleMinimum ?? wholesaleMinimum,
      quantity: (current?.quantity || 0) + item.quantity,
    });
  }
  const requiredPieces = [...productRequirements.values()].reduce((sum, item) => sum + item.minimum, 0);
  const remaining = [...productRequirements.values()].reduce((sum, item) => sum + Math.max(0, item.minimum - item.quantity), 0);
  const hasRetailItems = items.some(item => item.purchaseType !== 'WHOLESALE');
  const readyToOrder = productRequirements.size > 0 && remaining === 0 && !hasRetailItems && !busy;
  const reservedByVariant = useMemo(() => {
    const reserved: Record<string, number> = {};
    for (const item of items) {
      if (item.purchaseType === 'WHOLESALE' && item.variantId) reserved[item.variantId] = (reserved[item.variantId] || 0) + item.quantity;
    }
    for (const item of selections) reserved[item.variantId] = (reserved[item.variantId] || 0) + item.quantity;
    return reserved;
  }, [items, selections]);

  function addSelection(line: WholesaleSelection) {
    const key = selectionKey(line);
    const previous = selections.find(item => selectionKey(item) === key)?.quantity || 0;
    const alreadyInBag = items.filter(item => item.purchaseType === 'WHOLESALE' && item.variantId === line.variantId).reduce((sum, item) => sum + item.quantity, 0);
    if (previous + alreadyInBag + line.quantity > line.stock) return `Only ${Math.max(0, line.stock - previous - alreadyInBag)} more available for this colour and size.`;
    setSelections(current => {
      const existing = current.find(item => selectionKey(item) === key);
      if (existing) return current.map(item => selectionKey(item) === key ? { ...item, quantity: item.quantity + line.quantity } : item);
      return [...current, line];
    });
    setFeedback('');
    return `${line.quantity} selected · ${line.color || 'Colour'} · ${line.size || 'Size'}`;
  }

  function removeSelection(key: string) {
    setSelections(current => current.filter(item => selectionKey(item) !== key));
    setFeedback('');
  }

  function finishOrder(buyNow: boolean) {
    if (hasRetailItems) { setFeedback('Your bag has retail items. Clear the retail bag before adding a wholesale order.'); return; }
    if (remaining > 0) { setFeedback(`Add ${remaining} more piece${remaining === 1 ? '' : 's'} to meet the minimum for each selected product.`); return; }
    if (!selections.length) { router.push('/cart'); return; }

    setBusy(true);
    for (const selection of selections) {
      if (!add(selection)) {
        setFeedback('Could not add the wholesale selection. Please review your bag.');
        setBusy(false);
        return;
      }
    }
    setSelections([]);
    setFeedback('Wholesale order added to your bag.');
    setBusy(false);
    if (buyNow) router.push('/cart');
  }

  if (!products.length) return <div className="empty-state"><h3>Wholesale collection coming soon.</h3><p>Please contact AS Collection to discuss bulk availability.</p></div>;

  return <>
    <section className="wholesale-order-summary" aria-live="polite">
      <div className="wholesale-progress-copy"><div className="wholesale-progress-heading"><strong>Build your wholesale order</strong><span>{totalPieces} pieces · {requiredPieces} required across selected products</span></div>
        <progress max={Math.max(requiredPieces, 1)} value={Math.min(totalPieces, requiredPieces)}/>
        <p className={remaining ? 'minimum-note' : productRequirements.size ? 'success-note' : 'minimum-note'}>{remaining ? `Add ${remaining} more piece${remaining === 1 ? '' : 's'} to meet each product's minimum.` : productRequirements.size ? 'All selected products meet their wholesale minimum.' : `Each product has its own minimum; the default is ${wholesaleMinimum} pieces unless you set a product-specific amount.`}</p>
        {productRequirements.size > 0 && <ul className="wholesale-product-requirements">{[...productRequirements.values()].map(item => <li key={item.name}>{item.name}: {item.quantity} / {item.minimum} pieces {item.quantity >= item.minimum ? '✓' : `· add ${item.minimum - item.quantity}`}</li>)}</ul>}
        {currentWholesalePieces > 0 && <small>{currentWholesalePieces} wholesale piece{currentWholesalePieces === 1 ? '' : 's'} already in your bag.</small>}
        {hasRetailItems && <p className="error-note">Your bag currently has retail items. <Link href="/cart">Open your bag to clear them</Link> before placing a wholesale order.</p>}
        {selections.length > 0 && <details className="wholesale-selection-review"><summary>Review selected options ({selectedPieces} pieces)</summary>{selections.map(item => <div className="wholesale-selection-row" key={selectionKey(item)}><span>{item.name} · {item.color ? item.color.split('|')[0] : '—'} · {item.size || '—'} × {item.quantity}</span><button className="remove-link" type="button" onClick={() => removeSelection(selectionKey(item))}>Remove</button></div>)}</details>}
        {feedback && <p className={feedback.startsWith('Your') || feedback.startsWith('Could') ? 'error-note' : 'success-note'} role="status">{feedback}</p>}
      </div>
      <div className="wholesale-order-actions"><button className="button dark" type="button" disabled={!readyToOrder} onClick={() => finishOrder(false)}>{selections.length ? 'Add wholesale order to bag' : 'Go to wholesale bag'}</button><button className="button secondary" type="button" disabled={!readyToOrder} onClick={() => finishOrder(true)}>{selections.length ? 'Buy now' : 'Checkout now'}</button></div>
    </section>
    <div id="wholesale-products" className="wholesale-grid">{products.map(product => <WholesaleProduct key={product.id} product={product} wholesalePrice={wholesalePrice} wholesaleFallbackMinimum={wholesaleMinimum} reservedByVariant={reservedByVariant} onAddSelection={addSelection}/>)}</div>
  </>;
}
