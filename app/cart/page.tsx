'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { useCart } from '@/components/cart-context';
import { ColorSwatches } from '@/components/color-controls';
import { useCurrency } from '@/components/currency-provider';
import { isPakistan, parseInternationalCountries } from '@/lib/shipping';
import { DeliveryMap } from '@/components/delivery-map';
import { deliveryAddressError, type DeliveryDetails } from '@/lib/delivery-address';

type PaymentMethod = 'COD' | 'CARD' | 'BANK_TRANSFER';
type CheckoutSettings = {
  codEnabled: boolean; bankTransferEnabled: boolean; bankName: string; bankAccountTitle: string; bankIban: string;
  cardPaymentsEnabled: boolean; cardPaymentEnvironment?: 'sandbox' | 'production'; deliveryFee: number;
  freeDeliveryThreshold: number; wholesaleMinimum: number; internationalShippingEnabled: boolean;
  internationalCountries: string; internationalDeliveryDays: string; internationalDeliveryFeeUsdCents?: number | null;
};
type TransferInfo = { advanceAmount: number; remainingAmount: number; bank: { name: string; accountTitle: string; iban: string } };
type Quote = {
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  couponApplied?: boolean;
  couponMessage?: string;
  wholesaleMinimumMet?: boolean;
  wholesaleQuantityRemaining?: number;
  wholesaleRequirements?: { productId: string; productName: string; minimum: number; quantity: number; remaining: number }[];
  wholesaleSignature?: string;
};

function checkoutSessionKey() {
  try {
    const existing = sessionStorage.getItem('as-checkout-session');
    if (existing) return existing;
    const created = crypto.randomUUID();
    sessionStorage.setItem('as-checkout-session', created);
    return created;
  } catch {
    return crypto.randomUUID();
  }
}

export default function CartPage() {
  const { items, remove, quantity, clear, purchaseType } = useCart();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [deliveryDetails, setDeliveryDetails] = useState<DeliveryDetails>({ house: '', landmark: '' });
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('Pakistan');
  const [coupon, setCoupon] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [error, setError] = useState('');
  const [order, setOrder] = useState('');
  const [purchaseEventId, setPurchaseEventId] = useState('');
const [completedOrderTotal, setCompletedOrderTotal] = useState(0);
  const [completedPaymentMethod, setCompletedPaymentMethod] = useState<PaymentMethod>('COD');
  const [transferInfo, setTransferInfo] = useState<TransferInfo | null>(null);
  const [proofToken, setProofToken] = useState('');
  const [transferReference, setTransferReference] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofBusy, setProofBusy] = useState(false);
  const [proofMessage, setProofMessage] = useState('');
  const [settingsReady, setSettingsReady] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [completedType, setCompletedType] = useState<'RETAIL' | 'WHOLESALE'>('RETAIL');
  const [whatsApp, setWhatsApp] = useState('');
  const [busy, setBusy] = useState(false);
  const [saveNote, setSaveNote] = useState('');
  const [settings, setSettings] = useState<CheckoutSettings>({
    codEnabled: true, bankTransferEnabled: true, bankName: 'Faysal Bank', bankAccountTitle: 'Muhammad Anas', bankIban: 'PK49FAYS3504704000005507', cardPaymentsEnabled: false, deliveryFee: 250, freeDeliveryThreshold: 10000,
    wholesaleMinimum: 50, internationalShippingEnabled: false, internationalCountries: '', internationalDeliveryDays: '12–15 days',
  });
  const { formatPrice, currency } = useCurrency();
  const [quote, setQuote] = useState<Quote>({ subtotal: 0, discount: 0, shipping: 0, total: 0 });
  const requestKey = useRef('');
  const proofTokenRef = useRef('');
  const sessionKey = useRef('');
  const [checkoutSession, setCheckoutSession] = useState('');
  const wholesaleQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const isWholesale = items.length > 0 && purchaseType === 'WHOLESALE';
  const wholesaleMinimum = Number(settings.wholesaleMinimum) || 50;
  const wholesaleSignature = JSON.stringify(items.filter(item => item.purchaseType === 'WHOLESALE').map(item => [item.productId, item.quantity]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))));
  const quoteIsCurrent = quote.wholesaleSignature === wholesaleSignature;
  const localWholesaleRequirements = new Map<string, { name: string; minimum: number; quantity: number }>();
  for (const item of items.filter(item => item.purchaseType === 'WHOLESALE')) {
    const current = localWholesaleRequirements.get(item.productId);
    localWholesaleRequirements.set(item.productId, { name: item.name, minimum: item.wholesaleMinimum ?? wholesaleMinimum, quantity: (current?.quantity || 0) + item.quantity });
  }
  const minimumRemaining = quoteIsCurrent && quote.wholesaleQuantityRemaining !== undefined
    ? quote.wholesaleQuantityRemaining
    : [...localWholesaleRequirements.values()].reduce((sum, item) => sum + Math.max(0, item.minimum - item.quantity), 0);
  const internationalCountries = settings.internationalShippingEnabled ? parseInternationalCountries(settings.internationalCountries) : [];
  const isInternational = !isPakistan(country);
  const hasCustomStitching = items.some(item => item.fitting === 'CUSTOM');
  const internationalCardReady = settings.cardPaymentsEnabled && settings.cardPaymentEnvironment === 'production';
  const internationalCheckoutReady = settings.internationalShippingEnabled && Number.isInteger(settings.internationalDeliveryFeeUsdCents) && (settings.bankTransferEnabled || internationalCardReady);

  useEffect(() => {
    if ((isInternational || currency === 'USD' || !settings.codEnabled || hasCustomStitching) && paymentMethod === 'COD') {
      setPaymentMethod(settings.bankTransferEnabled ? 'BANK_TRANSFER' : 'CARD');
    } else if (!isInternational && currency === 'PKR' && paymentMethod === 'CARD' && !settings.cardPaymentsEnabled && settings.codEnabled) {
      setPaymentMethod('COD');
    }
  }, [country, currency, hasCustomStitching, paymentMethod, settings.bankTransferEnabled, settings.cardPaymentsEnabled, settings.codEnabled]);

  useEffect(() => {
    sessionKey.current = checkoutSessionKey();
setCheckoutSession(sessionKey.current);
    fetch('/api/settings').then(async response => {
      const data = await response.json().catch(() => null);
      if (!response.ok || !data || typeof data !== 'object' || typeof data.bankTransferEnabled !== 'boolean') {
        throw new Error('Store payment settings could not be loaded.');
      }
      setSettings(current => ({ ...current, ...data }));
      setSettingsReady(true);
      setSettingsError('');
    }).catch(() => {
      setSettingsReady(false);
      setSettingsError('Advance payment is unavailable because store payment settings could not be loaded.');
    });
  }, []);

  useEffect(() => {
    if (!items.length) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch('/api/checkout/quote', {
          method: 'POST', headers: { 'content-type': 'application/json' }, signal: controller.signal,
          body: JSON.stringify({
            purchaseType, paymentMethod, country, displayCurrency: currency,
            coupon: !isWholesale ? coupon.trim() || undefined : undefined,
            items: items.map(item => ({ productId: item.productId, variantId: item.variantId, quantity: item.quantity, color: item.color, size: item.size, fitting: item.fitting })),
          }),
        });
        const data = await response.json();
        if (response.ok) { setQuote({ ...data, wholesaleSignature: JSON.stringify(items.filter(item => item.purchaseType === 'WHOLESALE').map(item => [item.productId, item.quantity]).sort((a, b) => String(a[0]).localeCompare(String(b[0])))) }); setError(''); }
        else setError(data.error);
      } catch {
        if (!controller.signal.aborted) setError('Could not refresh basket pricing.');
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [items, coupon, purchaseType, isWholesale, paymentMethod, country, currency]);

  useEffect(() => {
    if (!items.length || !sessionKey.current || quote.total <= 0) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch('/api/checkout/progress', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          signal: controller.signal,
         body: JSON.stringify({
  sessionKey: sessionKey.current,
  step: address || city ? 'delivery' : phone || email || name ? 'contact' : 'opened',
  customerName: name || undefined,
  email: email || undefined,
  phone: phone || undefined,
  address: address || undefined,
  city: city || undefined,
  country: country || undefined,
  purchaseType,
  checkoutValue: quote.total,
currency,
  items: items.map(item => ({
    productId: item.productId,
    name: item.name,
    quantity: item.quantity,
    price: item.price,
    color: item.color,
    size: item.size,
   })),
}),
});
if (response.ok) setSaveNote('Details saved');
      } catch {
        if (!controller.signal.aborted) setSaveNote('');
      }
    }, 450);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [name, email, phone, address, city, country, purchaseType, items, quote.total, currency, checkoutSession]);
  useEffect(() => {
  if (!items.length || !sessionKey.current || quote.total <= 0) return;

  const pixel = (window as Window & {
    fbq?: (...args: unknown[]) => void;
  }).fbq;

  if (!pixel) return;

  const eventId = `initiate_checkout_${sessionKey.current}`;
  const storageKey = `meta_initiate_checkout_${sessionKey.current}`;

  try {
    if (sessionStorage.getItem(storageKey)) return;
  } catch {}

  pixel(
    'track',
    'InitiateCheckout',
    {
      value: quote.total,
      currency,
      content_ids: items.map(item => item.productId),
      content_type: 'product',
      num_items: items.reduce((sum, item) => sum + item.quantity, 0),
    },
    {
      eventID: eventId,
    }
  );

  try {
    sessionStorage.setItem(storageKey, 'sent');
  } catch {}
}, [items, quote.total, currency, checkoutSession]);

  useEffect(() => {
  if (
    !order ||
    completedPaymentMethod !== 'COD' ||
    !purchaseEventId
  ) return;

  const pixel = (window as Window & {
    fbq?: (...args: unknown[]) => void;
  }).fbq;

  if (!pixel) return;

  const storageKey = `meta_purchase_${purchaseEventId}`;

  try {
    if (sessionStorage.getItem(storageKey)) return;
  } catch {}

  pixel(
    'track',
    'Purchase',
    {
      value: completedOrderTotal,
      currency: 'PKR',
    },
    {
      eventID: purchaseEventId,
    }
  );

  try {
    sessionStorage.setItem(storageKey, 'sent');
  } catch {}
}, [
  order,
  completedPaymentMethod,
  purchaseEventId,
  completedOrderTotal,
]);
  async function checkout(event: React.FormEvent) {
    event.preventDefault();
    if (!isInternational) {
      const problem = deliveryAddressError(address, city, deliveryDetails);
      if (problem) { setError(problem); return; }
    }
    setBusy(true);
    setError('');
    if (!requestKey.current) requestKey.current = crypto.randomUUID();
    if (paymentMethod === 'BANK_TRANSFER' && !proofTokenRef.current) proofTokenRef.current = crypto.randomUUID();
    try {
      const response = await fetch('/api/checkout', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: requestKey.current,
          ...(paymentMethod === 'BANK_TRANSFER' ? { proofToken: proofTokenRef.current } : {}),
          sessionKey: sessionKey.current || undefined,
          customerName: name, email, phone, address, city, country,
          deliveryDetails: !isInternational ? deliveryDetails : undefined,
          paymentMethod, purchaseType, displayCurrency: currency,
          coupon: !isWholesale ? coupon.trim() || undefined : undefined,
          items: items.map(item => ({
            productId: item.productId, variantId: item.variantId, quantity: item.quantity,
            color: item.color, size: item.size, fitting: item.fitting, measurements: item.measurements,
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (paymentMethod === 'CARD' && data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }
      if (paymentMethod === 'CARD' && data.paymentStatus !== 'PAID') {
        throw new Error('Safepay did not confirm the checkout session. Please try again.');
      }
      setOrder(data.orderNumber);
      setPurchaseEventId(data.eventId || '');
setCompletedOrderTotal(Number(data.total) || 0);
      setCompletedPaymentMethod(paymentMethod);
      if (paymentMethod === 'BANK_TRANSFER') { setTransferInfo(data); setProofToken(data.proofToken); }
      setCompletedType(purchaseType);
      setWhatsApp(data.whatsappUrl || '');
      requestKey.current = '';
      proofTokenRef.current = '';
      try { sessionStorage.removeItem('as-checkout-session'); } catch {}
      clear();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Order could not be placed');
    } finally {
      setBusy(false);
    }
  }

  async function uploadProof(event: React.FormEvent) {
    event.preventDefault();
    if (!proofFile) { setProofMessage('Choose your payment screenshot first.'); return; }
    if (proofFile.size > 2 * 1024 * 1024) { setProofMessage('Payment screenshot must be 2 MB or smaller.'); return; }
    setProofBusy(true); setProofMessage('');
    const form = new FormData();
    form.set('orderNumber', order); form.set('proofToken', proofToken); form.set('transactionReference', transferReference); form.set('file', proofFile);
    try {
      const response = await fetch('/api/checkout/proof', { method: 'POST', body: form });
      const body = await response.text();
      let data: { message?: string; error?: string } | null = null;
      try { data = JSON.parse(body) as { message?: string; error?: string }; } catch { /* Host or proxy may return an HTML error page. */ }
      if (data) setProofMessage(response.ok ? data.message || 'Payment proof submitted.' : data.error || `Payment proof service returned HTTP ${response.status}.`);
      else setProofMessage(`Payment proof service returned an unexpected response (HTTP ${response.status}). Please try again later.`);
    } catch { setProofMessage('Could not reach the payment proof service.'); }
    finally { setProofBusy(false); }
  }

  if (order) {
    return <main className="page-wrap order-success">
      <span className="eyebrow">ORDER RECEIVED · {completedType}</span>
      <h1>Thank you for choosing AS Collection.</h1>
      <p>Your order reference is <strong>{order}</strong>. {completedPaymentMethod === 'CARD' ? 'Your card payment has been confirmed.' : completedPaymentMethod === 'BANK_TRANSFER' ? 'Transfer the advance below and submit the receipt for manual verification.' : 'Payment is due on delivery.'} Our team will review your order details.</p>
      {transferInfo && <section className="admin-card"><h2>{transferInfo.bank.name} · Bank transfer</h2><p><strong>Amount to transfer: PKR {Number(transferInfo.advanceAmount).toLocaleString('en-PK')}</strong>{completedType === 'WHOLESALE' && isPakistan(country) && <><br/>Remaining PKR {Number(transferInfo.remainingAmount).toLocaleString('en-PK')} is due by COD on delivery.</>}</p><p>Account title: <strong>{transferInfo.bank.accountTitle}</strong><br/>IBAN: <strong>{transferInfo.bank.iban}</strong><br/>Transfer reference: <strong>{order}</strong></p><p>Order expires 36 hours after it was placed, even if a screenshot is submitted. Admin must verify the payment before confirmation.</p><form onSubmit={uploadProof}><p className="small-note">The system checks the recipient account details, exact amount, and transaction reference. If the bank masks the IBAN, the recipient name, bank, and visible account digits must match. Admin still verifies payment before confirming the order.</p><label className="field-label">Bank transaction reference<input required minLength={6} maxLength={120} value={transferReference} onChange={e=>setTransferReference(e.target.value)}/></label><label className="field-label">Payment screenshot (JPEG, PNG, WebP · max 2 MB)<input required type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setProofFile(e.target.files?.[0]||null)}/></label><button className="button dark" disabled={proofBusy}>{proofBusy?'Analyzing slip…':'Analyze & submit proof'}</button>{proofMessage&&<p className="small-note">{proofMessage}</p>}</form></section>}
      {whatsApp && <p><a className="button gold" href={whatsApp} target="_blank" rel="noopener noreferrer">Share order in WhatsApp</a><small className="whatsapp-note">WhatsApp opens with your order details. Please press Send in WhatsApp.</small></p>}
      <Link className="button dark" href="/">Continue shopping</Link>
      <p><Link className="text-link" href="/account">Track or cancel this order</Link></p>
    </main>;
  }

  return <main className="page-wrap">
    <div className="collection-title">
      <span className="eyebrow">YOUR SELECTION · {isWholesale ? 'WHOLESALE' : 'RETAIL'}</span>
      <h1>Checkout</h1>
      {items.length > 0 && <p>One form for delivery and payment. Your details are saved as you type — no account needed.</p>}
    </div>

    {!items.length ? (
      <div className="empty-state">
        <h3>Your bag is waiting for something special.</h3>
        <p>Choose retail shopping or browse the wholesale collection.</p>
        <Link className="button dark" href="/collections/new-arrivals">Shop retail</Link>{' '}
        <Link className="button outline" href="/wholesale">Shop wholesale</Link>
      </div>
    ) : (
      <div className="checkout-shell">
        <section className="checkout-summary-panel">
          <div className="cart-actions">
            <span>{wholesaleQuantity} {isWholesale ? 'wholesale pieces' : 'items'}</span>
            <button className="remove-link" type="button" onClick={clear}>Clear bag</button>
          </div>
          {items.map(item => (
            <article className="cart-line" key={item.key}>
              <div className="cart-thumb">{item.image ? <Image src={item.image} alt="" width={160} height={200} unoptimized/> : <span>AS</span>}</div>
              <div className="cart-info">
                <Link href={`/product/${item.slug}`}><h3>{item.name}</h3></Link>
                <div className="cart-variant-details">{item.color && <ColorSwatches colors={[item.color]} compact/>}{[item.size, item.fitting === 'CUSTOM' ? 'Custom fit' : null].filter(Boolean).join(' · ')}</div>
                <label>Qty <input type="number" min="1" max={isWholesale ? '10000' : '20'} value={item.quantity} onChange={event => quantity(item.key, Number(event.target.value))}/></label>
                <button className="remove-link" type="button" onClick={() => remove(item.key)}>Remove</button>
              </div>
              <strong>{formatPrice(item.price * item.quantity, item.usdPriceCents == null ? null : item.usdPriceCents * item.quantity)}</strong>
            </article>
          ))}
          {isWholesale && <div className={minimumRemaining ? 'minimum-note' : 'success-note'}>{quoteIsCurrent && quote.wholesaleRequirements?.length ? <ul>{quote.wholesaleRequirements.map(requirement => <li key={requirement.productId}>{requirement.productName}: {requirement.quantity} / {requirement.minimum} pieces{requirement.remaining ? ` · add ${requirement.remaining}` : ' · minimum reached'}</li>)}</ul> : minimumRemaining ? `Add ${minimumRemaining} more piece${minimumRemaining === 1 ? '' : 's'} to meet the minimum for each product.` : 'Each product meets its wholesale minimum.'}</div>}
          <div className="totals">
            <p><span>Subtotal</span><strong>{formatPrice(quote.subtotal)}</strong></p>
            {quote.discount > 0 && <p><span>Discount</span><strong>−{formatPrice(quote.discount)}</strong></p>}
            <p><span>Delivery</span><strong>{quote.shipping ? formatPrice(quote.shipping) : 'Complimentary'}</strong></p>
            <p className="grand-total"><span>Total</span><strong>{formatPrice(quote.total)}</strong></p>
          </div>
        </section>

        <form className="checkout-form-panel" onSubmit={checkout}>
          <div className="checkout-form-heading">
            <div>
              <span className="eyebrow">DELIVERY & PAYMENT</span>
              <h2>Where should we send this?</h2>
            </div>
            {saveNote && <small className="checkout-save-note">{saveNote}</small>}
          </div>

          <label className="field-label">Full name<input required autoComplete="name" value={name} onChange={event => setName(event.target.value)}/></label>
          <label className="field-label">WhatsApp number<input required type="tel" autoComplete="tel" inputMode="tel" placeholder="03001234567" value={phone} onChange={event => setPhone(event.target.value)}/></label>
          <label className="field-label">Email<input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)}/></label>
          {!isInternational && <DeliveryMap details={deliveryDetails} onDetails={setDeliveryDetails} onAddress={setAddress} onCity={setCity} />}
          <label className="field-label">Delivery address<textarea required autoComplete="street-address" value={address} onChange={event => { setAddress(event.target.value); setDeliveryDetails(d => ({ ...d, pin: undefined })); }}/></label>
          {!isInternational && <>
            <label className="field-label">House / building number (or landmark below)<input maxLength={100} value={deliveryDetails.house} onChange={event => setDeliveryDetails(d => ({ ...d, house: event.target.value }))}/></label>
            <label className="field-label">Nearby landmark (if no house number)<input maxLength={250} value={deliveryDetails.landmark} onChange={event => setDeliveryDetails(d => ({ ...d, landmark: event.target.value }))}/></label>
          </>}
          <div className="checkout-two-col">
            <label className="field-label">City<input required autoComplete="address-level2" value={city} onChange={event => { setCity(event.target.value); setDeliveryDetails(d => ({ ...d, pin: undefined })); }}/></label>
            <label className="field-label">Country<select required value={country} onChange={event => { const next = event.target.value; setCountry(next); setPaymentMethod(isPakistan(next) && currency === 'PKR' && settings.codEnabled ? 'COD' : settings.bankTransferEnabled ? 'BANK_TRANSFER' : 'CARD'); }}><option value="Pakistan">Pakistan</option>{internationalCountries.map((value: string) => <option key={value} value={value}>{value}</option>)}</select></label>
          </div>
          <p className="small-note">{isInternational ? `Estimated international delivery: ${settings.internationalDeliveryDays || '12–15 days'}. Advance payment by bank transfer or card is required.` : isWholesale ? 'Estimated wholesale delivery: 12–15 days after confirmation.' : 'Estimated retail delivery: 4–6 days after confirmation.'}</p>

          <fieldset className="payment-options">
            <legend>Payment method</legend>
            {!isInternational && currency === 'PKR' && !hasCustomStitching && <label><input type="radio" name="paymentMethod" value="COD" checked={paymentMethod === 'COD'} onChange={() => setPaymentMethod('COD')} disabled={!settings.codEnabled}/> Cash on Delivery <span>Pay when your order arrives</span></label>}
            <label><input type="radio" name="paymentMethod" value="BANK_TRANSFER" checked={paymentMethod === 'BANK_TRANSFER'} onChange={() => setPaymentMethod('BANK_TRANSFER')} disabled={!settingsReady || !settings.bankTransferEnabled}/> Bank transfer <span>{!settingsReady ? 'Temporarily unavailable' : !settings.bankTransferEnabled ? 'Currently disabled' : isInternational || currency === 'USD' || !isWholesale ? 'Full advance payment' : '40% advance · remaining 60% COD at delivery'}</span></label>
            {(settings.cardPaymentsEnabled || isInternational) && <label><input type="radio" name="paymentMethod" value="CARD" checked={paymentMethod === 'CARD'} onChange={() => setPaymentMethod('CARD')} disabled={!settings.cardPaymentsEnabled || (isInternational && !internationalCardReady)}/> Card payment <span>{internationalCardReady || (!isInternational && settings.cardPaymentsEnabled) ? 'Secure card payment' : 'Unavailable until the live gateway is configured'}</span></label>}
          </fieldset>
          {hasCustomStitching && <p className="small-note">Custom stitching orders require advance payment. Cash on Delivery is not available.</p>}
          {settingsError && !isInternational && <p className="error-note">{settingsError}</p>}
          {paymentMethod === 'BANK_TRANSFER' && <p className="small-note">After placing your order, the bank account and exact advance amount will appear. Bank transfers must be paid in full for USD or international orders. The 36-hour order timer starts when you place the order.</p>}

          {!isWholesale && <label className="field-label">Coupon code<input value={coupon} onChange={event => setCoupon(event.target.value.toUpperCase())} onBlur={() => setCoupon(value => value.trim())}/></label>}
          {quote.couponMessage && <p className={quote.couponApplied ? 'success-note' : 'error-note'}>{quote.couponMessage}</p>}
          {isInternational && !internationalCheckoutReady && <p className="error-note">International checkout is not ready yet.</p>}
          {paymentMethod === 'COD' && !settings.codEnabled && <p className="error-note">Cash on Delivery is currently unavailable.</p>}
          {items.length > 0 && error && <p className="error-note">{error}</p>}

          <button className="button dark wide" disabled={busy || (paymentMethod === 'COD' && (!settings.codEnabled || isInternational || currency === 'USD' || hasCustomStitching)) || (paymentMethod === 'BANK_TRANSFER' && (!settingsReady || !settings.bankTransferEnabled)) || (paymentMethod === 'CARD' && (!settings.cardPaymentsEnabled || (isInternational && !internationalCardReady))) || (isInternational && !internationalCheckoutReady) || (isWholesale && (!quoteIsCurrent || quote.wholesaleMinimumMet !== true))}>
            {busy ? (paymentMethod === 'CARD' ? 'Opening card checkout…' : 'Placing order…') : isWholesale && minimumRemaining > 0 ? `Add ${minimumRemaining} more pieces` : paymentMethod === 'CARD' ? 'Pay by card · 5% off' : paymentMethod === 'BANK_TRANSFER' ? 'Place bank transfer order' : 'Place Cash on Delivery order'}
          </button>
          <p className="checkout-policy-links">By placing an order you agree to our <Link href="/policies/terms">Terms</Link>, <Link href="/policies/shipping">Shipping</Link>, <Link href="/policies/returns">Returns</Link>, and <Link href="/policies/privacy">Privacy</Link>.</p>
          <small>No account required. Prices and stock are checked again when you place the order.</small>
        </form>
      </div>
    )}
  </main>;
}
