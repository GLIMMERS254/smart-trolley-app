// Vercel Serverless Function: Safaricom Daraja STK Push Callback Webhook
// Automatically logs the real M-Pesa Receipt Number (e.g., SL68K92P1X) into Supabase.

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ResultCode: 1, ResultDesc: 'Method not allowed' });
  }

  try {
    const body = req.body || {};
    const stkCallback = body?.Body?.stkCallback;

    if (!stkCallback) {
      return res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted (Empty Callback)' });
    }

    const resultCode = Number(stkCallback.ResultCode);
    const checkoutRequestId = stkCallback.CheckoutRequestID || '';

    if (resultCode === 0) {
      const items = stkCallback.CallbackMetadata?.Item || [];
      const getMeta = (name) => items.find((i) => i.Name === name)?.Value;

      const amount = Number(getMeta('Amount') || 0);
      const mpesaReceipt = String(getMeta('MpesaReceiptNumber') || '');
      const phone = String(getMeta('PhoneNumber') || '');

      const supabaseUrl = process.env.VITE_SUPABASE_URL;
      const supabaseKey =
        process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

      if (supabaseUrl && supabaseKey && mpesaReceipt) {
        await fetch(`${supabaseUrl}/rest/v1/st_transactions`, {
          method: 'POST',
          headers: {
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`,
            'Content-Type': 'application/json',
            Prefer: 'resolution=merge-duplicates'
          },
          body: JSON.stringify({
            id: `mpesa-${mpesaReceipt}`,
            tx_code: `MP-${mpesaReceipt}`,
            type: 'MPESA_STK_CONFIRMED',
            order_id: checkoutRequestId,
            account_name: phone,
            amount_kes: amount,
            payment_method: 'Safaricom M-Pesa Daraja',
            mpesa_ref: mpesaReceipt,
            status: 'COMPLETED',
            created_at: new Date().toISOString()
          })
        });
      }
    }

    return res.status(200).json({
      ResultCode: 0,
      ResultDesc: 'Callback received and processed successfully'
    });
  } catch (err) {
    return res.status(200).json({
      ResultCode: 0,
      ResultDesc: `Logged with warning: ${err.message}`
    });
  }
}