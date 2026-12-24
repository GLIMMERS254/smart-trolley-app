import { randomUUID } from 'node:crypto';
import {
  getDarajaAccessToken,
  getDarajaConfig,
  getDarajaTimestamp,
  getSupabaseServerConfig,
  normalizeKenyanPhone,
  supabaseRequest
} from './daraja.js';

const MPESA_WALLET_ENABLED = false;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  if (!MPESA_WALLET_ENABLED) {
    return res.status(503).json({
      ok: false,
      error: 'Daraja top-ups are disabled. The app is in wallet test mode; no M-Pesa prompt can be sent.'
    });
  }

  let supabase;
  let topupId = '';
  try {
    const { accountId, amount, phone } = req.body || {};
    const account = String(accountId || '').trim();
    const formattedPhone = normalizeKenyanPhone(phone);
    const numericAmount = Number(amount);
    if (!account || !formattedPhone) {
      return res.status(400).json({
        ok: false,
        error: 'Sign in and enter a valid Kenyan M-Pesa phone number.'
      });
    }
    if (!Number.isInteger(numericAmount) || numericAmount < 10 || numericAmount > 100000) {
      return res.status(400).json({
        ok: false,
        error: 'Wallet top-ups must be a whole KES amount between 10 and 100,000.'
      });
    }

    const daraja = getDarajaConfig();
    supabase = getSupabaseServerConfig();
    const accountRows = await supabaseRequest(
      supabase,
      `st_accounts?select=id,role&id=eq.${encodeURIComponent(account)}&limit=1`
    );
    if (!accountRows?.length || accountRows[0].role !== 'customer') {
      return res.status(404).json({ ok: false, error: 'Buyer account was not found.' });
    }

    const cutoff = new Date(Date.now() - 60_000).toISOString();
    const activeTopups = await supabaseRequest(
      supabase,
      `st_wallet_topups?select=id&account_id=eq.${encodeURIComponent(account)}&status=in.(REQUESTING,PENDING)&created_at=gte.${encodeURIComponent(cutoff)}&limit=1`
    );
    if (activeTopups?.length) {
      return res.status(429).json({
        ok: false,
        error: 'A wallet top-up is already pending. Wait a minute before requesting another.'
      });
    }

    topupId = randomUUID();
    await supabaseRequest(supabase, 'st_wallet_topups', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        id: topupId,
        account_id: account,
        amount_kes: numericAmount,
        phone: formattedPhone,
        status: 'REQUESTING'
      })
    });

    const accessToken = await getDarajaAccessToken(daraja);
    const timestamp = getDarajaTimestamp();
    const password = Buffer.from(
      `${daraja.shortCode}${daraja.passkey}${timestamp}`
    ).toString('base64');
    const host = String(
      req.headers['x-forwarded-host'] || req.headers.host || ''
    ).split(',')[0].trim();
    const callbackUrl =
      process.env.MPESA_WALLET_CALLBACK_URL ||
      (host ? `https://${host}/api/mpesa/wallet-topup-callback` : '');
    if (!callbackUrl.startsWith('https://')) {
      throw new Error('Set MPESA_WALLET_CALLBACK_URL to an HTTPS callback URL.');
    }

    const stkResponse = await fetch(
      `${daraja.baseUrl}/mpesa/stkpush/v1/processrequest`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          BusinessShortCode: daraja.shortCode,
          Password: password,
          Timestamp: timestamp,
          TransactionType:
            process.env.MPESA_TRANSACTION_TYPE || 'CustomerPayBillOnline',
          Amount: numericAmount,
          PartyA: formattedPhone,
          PartyB: process.env.MPESA_PARTY_B || daraja.shortCode,
          PhoneNumber: formattedPhone,
          CallBackURL: callbackUrl,
          AccountReference: `WALLET-${topupId.slice(0, 8)}`,
          TransactionDesc: 'Smart Trolley wallet top-up'
        })
      }
    );
    const stkResult = await stkResponse.json();
    if (
      !stkResponse.ok ||
      String(stkResult.ResponseCode) !== '0' ||
      !stkResult.CheckoutRequestID
    ) {
      const error =
        stkResult.errorMessage ||
        stkResult.ResponseDescription ||
        'Safaricom did not accept the STK Push request.';
      await supabaseRequest(
        supabase,
        `st_wallet_topups?id=eq.${encodeURIComponent(topupId)}`,
        {
          method: 'PATCH',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ status: 'FAILED', result_desc: error })
        }
      );
      return res.status(502).json({ ok: false, error });
    }

    await supabaseRequest(
      supabase,
      `st_wallet_topups?id=eq.${encodeURIComponent(topupId)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          status: 'PENDING',
          checkout_request_id: stkResult.CheckoutRequestID,
          merchant_request_id: stkResult.MerchantRequestID || ''
        })
      }
    );

    return res.status(200).json({
      ok: true,
      message: stkResult.CustomerMessage || 'Approve the M-Pesa prompt to fund your wallet.',
      topupId,
      mode: daraja.environment
    });
  } catch (error) {
    if (supabase && topupId) {
      try {
        await supabaseRequest(
          supabase,
          `st_wallet_topups?id=eq.${encodeURIComponent(topupId)}&status=eq.REQUESTING`,
          {
            method: 'PATCH',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({
              status: 'FAILED',
              result_desc: error?.message || 'Could not start the wallet top-up.'
            })
          }
        );
      } catch (updateError) {
        console.error('Could not record the failed wallet top-up:', updateError.message);
      }
    }
    const message = error?.message || 'Could not start the wallet top-up.';
    console.error('M-Pesa wallet top-up request failed:', message);
    return res.status(500).json({ ok: false, error: message });
  }
}
