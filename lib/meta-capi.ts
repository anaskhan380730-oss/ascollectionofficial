import { createHash } from 'node:crypto';

const META_GRAPH_VERSION = 'v25.0';
const META_TEST_EVENT_CODE = process.env.META_TEST_EVENT_CODE;

type MetaUserData = {
  email?: string | null;
  phone?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  city?: string | null;
  country?: string | null;
  externalId?: string | null;
  clientIpAddress?: string | null;
  clientUserAgent?: string | null;
  fbc?: string | null;
  fbp?: string | null;
};

type MetaEvent = {
  eventName: string;
  eventId: string;
  eventSourceUrl: string;
  eventTime?: number;
  actionSource?: 'website';
  userData?: MetaUserData;
  customData?: Record<string, unknown>;
};

function normalize(value?: string | null) {
  return value?.trim().toLowerCase() || '';
}

function hash(value?: string | null) {
  const normalized = normalize(value);
  return normalized
    ? createHash('sha256').update(normalized).digest('hex')
    : undefined;
}

function normalizePhone(value?: string | null) {
  return value?.replace(/\D/g, '') || '';
}

export async function sendMetaEvent(event: MetaEvent) {
  const pixelId = process.env.META_PIXEL_ID;
  const accessToken = process.env.META_ACCESS_TOKEN;

  if (!pixelId || !accessToken) {
    console.error('Meta CAPI credentials are missing.');
    return { success: false };
  }

  if (!event.eventName || !event.eventId || !event.eventSourceUrl) {
    console.error('Meta event is missing required fields.');
    return { success: false };
  }

  const user = event.userData || {};

  const userData = {
    em: hash(user.email),
    ph: hash(normalizePhone(user.phone)),
    fn: hash(user.firstName),
    ln: hash(user.lastName),
    ct: hash(user.city),
    country: hash(user.country),
    external_id: hash(user.externalId),
    client_ip_address: user.clientIpAddress || undefined,
    client_user_agent: user.clientUserAgent || undefined,
    fbc: user.fbc || undefined,
    fbp: user.fbp || undefined,
  };

 const payload = {
  ...(META_TEST_EVENT_CODE
    ? { test_event_code: META_TEST_EVENT_CODE }
    : {}),
  data: [
    {
      event_name: event.eventName,
      event_time: event.eventTime || Math.floor(Date.now() / 1000),
      event_id: event.eventId,
      action_source: event.actionSource || 'website',
      event_source_url: event.eventSourceUrl,
      user_data: Object.fromEntries(
        Object.entries(userData).filter(([, value]) => value !== undefined)
      ),
      custom_data: event.customData || {},
    },
  ],
};
  try {
    const response = await fetch(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/${pixelId}/events?access_token=${encodeURIComponent(accessToken)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        cache: 'no-store',
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error('Meta CAPI error:', result);
      return { success: false, result };
    }

    return { success: true, result };
  } catch (error) {
    console.error('Meta CAPI request failed:', error);
    return { success: false };
  }
}
