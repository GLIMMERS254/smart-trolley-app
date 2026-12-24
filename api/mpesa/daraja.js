export function getDarajaConfig() {
  const consumerKey = process.env.MPESA_CONSUMER_KEY;
  const consumerSecret = process.env.MPESA_CONSUMER_SECRET;
  const shortCode = process.env.MPESA_SHORTCODE;
  const passkey = process.env.MPESA_PASSKEY;
  const environment = String(process.env.MPESA_ENV || 'sandbox').toLowerCase();

  if (!consumerKey || !consumerSecret || !shortCode || !passkey) {
    throw new Error(
      'Daraja is not configured. Set MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_SHORTCODE, and MPESA_PASSKEY.'
    );
  }
  if (!['sandbox', 'production'].includes(environment)) {
    throw new Error('MPESA_ENV must be either "sandbox" or "production".');
  }

  return {
    consumerKey,
    consumerSecret,
    shortCode,
    passkey,
    environment,
    baseUrl:
      environment === 'production'
        ? 'https://api.safaricom.co.ke'
        : 'https://sandbox.safaricom.co.ke'
  };
}

export function normalizeKenyanPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length === 12) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `254${digits.slice(1)}`;
  if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) {
    return `254${digits}`;
  }
  return '';
}

export function getDarajaTimestamp() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return (
    `${now.getUTCFullYear()}` +
    `${pad(now.getUTCMonth() + 1)}` +
    `${pad(now.getUTCDate())}` +
    `${pad(now.getUTCHours())}` +
    `${pad(now.getUTCMinutes())}` +
    `${pad(now.getUTCSeconds())}`
  );
}

export async function getDarajaAccessToken(config) {
  const auth = Buffer.from(
    `${config.consumerKey}:${config.consumerSecret}`
  ).toString('base64');
  const response = await fetch(
    `${config.baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: `Basic ${auth}` } }
  );
  const data = await response.json();
  if (!response.ok || !data.access_token) {
    throw new Error(data.errorMessage || 'Daraja OAuth authentication failed.');
  }
  return data.access_token;
}

export async function queryDarajaStk(config, checkoutRequestId) {
  const accessToken = await getDarajaAccessToken(config);
  const timestamp = getDarajaTimestamp();
  const password = Buffer.from(
    `${config.shortCode}${config.passkey}${timestamp}`
  ).toString('base64');
  const response = await fetch(
    `${config.baseUrl}/mpesa/stkpushquery/v1/query`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        BusinessShortCode: config.shortCode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId
      })
    }
  );
  const data = await response.json();
  if (!response.ok || data.ResponseCode !== '0') {
    throw new Error(
      data.errorMessage || data.ResponseDescription || 'Daraja could not verify the STK result.'
    );
  }
  return data;
}

export function getSupabaseServerConfig() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY for wallet top-ups.');
  }
  return { url: url.replace(/\/+$/, ''), serviceRoleKey };
}

export async function supabaseRequest(config, path, options = {}) {
  const response = await fetch(`${config.url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(body?.message || body?.error || 'Supabase wallet operation failed.');
  }
  return body;
}
