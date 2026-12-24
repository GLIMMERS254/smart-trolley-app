import {
  getDarajaConfig,
  getSupabaseServerConfig,
  normalizeKenyanPhone,
  queryDarajaStk,
  supabaseRequest
} from './daraja.js';

const MPESA_WALLET_ENABLED = false;

function callbackResult(res, status, resultCode, resultDesc) {
  return res.status(status).json({ ResultCode: resultCode, ResultDesc: resultDesc });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return callbackResult(res, 405, 1, 'Method not allowed');
  }
  if (!MPESA_WALLET_ENABLED) {
    return callbackResult(res, 503, 1, 'Daraja wallet callbacks are disabled in test mode');
  }

  try {
    const callback = req.body?.Body?.stkCallback;
    const checkoutRequestId = String(callback?.CheckoutRequestID || '');
    if (!callback || !checkoutRequestId) {
      return callbackResult(res, 400, 1, 'Invalid STK callback payload');
    }

    const supabase = getSupabaseServerConfig();
    const encodedId = encodeURIComponent(checkoutRequestId);
    const topups = await supabaseRequest(
      supabase,
      `st_wallet_topups?select=id,account_id,amount_kes,phone,status&checkout_request_id=eq.${encodedId}&limit=1`
    );
    const topup = topups?.[0];
    if (!topup) {
      console.error('Received Daraja callback for an unknown wallet top-up.');
      return callbackResult(res, 404, 1, 'Wallet top-up was not found');
    }
    if (topup.status === 'COMPLETED') {
      return callbackResult(res, 200, 0, 'Wallet top-up was already credited');
    }
    if (topup.status !== 'PENDING') {
      return callbackResult(res, 200, 0, 'Wallet top-up is not pending');
    }

    const resultCode = Number(callback.ResultCode);
    if (resultCode !== 0) {
      const description = String(callback.ResultDesc || 'Customer did not complete payment.');
      await supabaseRequest(
        supabase,
        `st_wallet_topups?id=eq.${encodeURIComponent(topup.id)}&status=eq.PENDING`,
        {
          method: 'PATCH',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({
            status: 'FAILED',
            result_code: String(resultCode),
            result_desc: description
          })
        }
      );
      return callbackResult(res, 200, 0, 'Failed payment recorded');
    }

    const callbackItems = callback.CallbackMetadata?.Item || [];
    const readMetadata = (name) =>
      callbackItems.find((item) => item.Name === name)?.Value;
    const paidAmount = Number(readMetadata('Amount'));
    const receipt = String(readMetadata('MpesaReceiptNumber') || '').trim();
    const paidPhone = normalizeKenyanPhone(readMetadata('PhoneNumber'));
    if (
      !Number.isFinite(paidAmount) ||
      paidAmount !== Number(topup.amount_kes) ||
      !receipt ||
      !paidPhone ||
      paidPhone !== topup.phone
    ) {
      console.error('Daraja callback amount or payer phone did not match the wallet top-up.');
      return callbackResult(res, 400, 1, 'Payment details did not match the wallet top-up');
    }

    const daraja = getDarajaConfig();
    const verifiedResult = await queryDarajaStk(daraja, checkoutRequestId);
    if (Number(verifiedResult.ResultCode) !== 0) {
      console.error('Daraja STK query did not confirm the wallet top-up.');
      return callbackResult(res, 502, 1, 'Daraja has not confirmed the payment yet');
    }

    const creditResult = await supabaseRequest(supabase, 'rpc/credit_wallet_topup', {
      method: 'POST',
      body: JSON.stringify({
        p_checkout_request_id: checkoutRequestId,
        p_mpesa_receipt: receipt,
        p_amount: paidAmount,
        p_phone: paidPhone
      })
    });
    if (!creditResult?.ok) {
      console.error(
        'Daraja payment verification succeeded, but wallet credit was not applied:',
        creditResult?.error || 'Unknown database response'
      );
      return callbackResult(res, 500, 1, 'Wallet credit could not be completed');
    }

    return callbackResult(res, 200, 0, 'Wallet top-up credited');
  } catch (error) {
    console.error('M-Pesa wallet callback failed:', error?.message || error);
    return callbackResult(res, 500, 1, 'Wallet callback processing failed');
  }
}
