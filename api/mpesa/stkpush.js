// Vercel Serverless Function: Safaricom Daraja M-Pesa Express (STK Push)
// Keeps Consumer Key, Consumer Secret, and Lipa Na M-Pesa Passkey strictly server-side.

function normalizeKenyanPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length === 12) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `254${digits.slice(1)}`;
  if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) {
    return `254${digits}`;
  }
  return '';
}

function getDarajaTimestamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${now.getUTCFullYear()}` +
    `${pad(now.getUTCMonth() + 1)}` +
    `${pad(now.getUTCDate())}` +
    `${pad(now.getUTCHours())}` +
    `${pad(now.getUTCMinutes())}` +
    `${pad(now.getUTCSeconds())}`
  );
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const {
      phone,
      amount,
      orderCode = 'ORD-ESCROW',
      shopName = 'Smart Trolley',
      callbackBaseUrl
    } = req.body || {};

    const formattedPhone = normalizeKenyanPhone(phone);
    if (!formattedPhone) {
      return res.status(400).json({
        ok: false,
        error: 'Enter a valid Kenyan Safaricom number (e.g. 0712345678 or 254712345678).'
      });
    }

    const numericAmount = Math.max(1, Math.round(Number(amount || 0)));
    if (!numericAmount || Number.isNaN(numericAmount)) {
      return res.status(400).json({ ok: false, error: 'Invalid KES amount.' });
    }

    const consumerKey = process.env.MPESA_CONSUMER_KEY;
    const consumerSecret = process.env.MPESA_CONSUMER_SECRET;
    const shortCode = process.env.MPESA_SHORTCODE || '174379';
    const passkey =
      process.env.MPESA_PASSKEY ||
      'bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919';
    const mpesaEnv = (process.env.MPESA_ENV || 'sandbox').toLowerCase();

    const baseUrl =
      mpesaEnv === 'production'
        ? 'https://api.safaricom.co.ke'
        : 'https://sandbox.safaricom.co.ke';

    if (!consumerKey || !consumerSecret) {
      const simCheckoutId = `ws_CO_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
      return res.status(200).json({
        ok: true,
        mode: 'sandbox_demo',
        CheckoutRequestID: simCheckoutId,
        MerchantRequestID: `MR-${Date.now()}`,
        CustomerMessage: `Success. Request accepted for processing (${formattedPhone})`,
        note: 'Add MPESA_CONSUMER_KEY & MPESA_CONSUMER_SECRET in Vercel Environment Variables to trigger live Safaricom STK Push.'
      });
    }

    const authHeader = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
    const tokenRes = await fetch(
      `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
      {
        method: 'GET',
        headers: { Authorization: `Basic ${authHeader}` }
      }
    );

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      return res.status(502).json({
        ok: false,
        error: tokenData.errorMessage || 'Failed to authenticate with Safaricom Daraja OAuth.'
      });
    }

    const timestamp = getDarajaTimestamp();
    const password = Buffer.from(`${shortCode}${passkey}${timestamp}`).toString('base64');
    const hostOrigin =
      callbackBaseUrl ||
      (req.headers.host ? `https://${req.headers.host}` : 'https://smart-trolley-shops.vercel.app');
    const callbackUrl = process.env.MPESA_CALLBACK_URL || `${hostOrigin}/api/mpesa/callback`;

    const stkPayload = {
      BusinessShortCode: shortCode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: process.env.MPESA_TRANSACTION_TYPE || 'CustomerPayBillOnline',
      Amount: numericAmount,
      PartyA: formattedPhone,
      PartyB: process.env.MPESA_PARTY_B || shortCode,
      PhoneNumber: formattedPhone,
      CallBackURL: callbackUrl,
      AccountReference: String(orderCode).slice(0, 12),
      TransactionDesc: `Escrow ${String(shopName).slice(0, 18)}`
    };

    const stkRes = await fetch(`${baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(stkPayload)
    });

    const stkData = await stkRes.json();
    if (!stkRes.ok || stkData.ResponseCode !== '0') {
      return res.status(400).json({
        ok: false,
        error:
          stkData.errorMessage ||
          stkData.ResponseDescription ||
          'Safaricom rejected the STK Push request.'
      });
    }

    return res.status(200).json({
      ok: true,
      mode: mpesaEnv,
      CheckoutRequestID: stkData.CheckoutRequestID,
      MerchantRequestID: stkData.MerchantRequestID,
      CustomerMessage: stkData.CustomerMessage
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || 'Internal server error processing M-Pesa STK Push.'
    });
  }
}