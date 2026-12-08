// Vercel Serverless Function: Real Kenyan Carrier SMS OTP Sender
// Sends real SMS messages branded as "Smart Trolley" via Africa's Talking or Twilio.

function normalizeKenyanPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length === 12) return `+${digits}`;
  if (digits.startsWith('0') && digits.length === 10) return `+254${digits.slice(1)}`;
  if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) {
    return `+254${digits}`;
  }
  return '';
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
    const { phone, purpose = 'register' } = req.body || {};
    const formattedPhone = normalizeKenyanPhone(phone);

    if (!formattedPhone) {
      return res.status(400).json({
        ok: false,
        error: 'Enter a valid Kenyan phone number (e.g. 0712345678 or +254712345678).'
      });
    }

    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    const actionLabel = purpose === 'reset_pin' ? 'PIN reset' : 'verification';
    const messageText = `Smart Trolley: Your ${actionLabel} code is ${otpCode}. Do not share this code with anyone. Valid for 10 minutes.`;

    // 1. Africa's Talking Real Kenyan Carrier SMS (Safaricom / Airtel / Telkom)
    const atApiKey = process.env.AFRICASTALKING_API_KEY;
    const atUsername = process.env.AFRICASTALKING_USERNAME;
    const atSenderId = process.env.AFRICASTALKING_SENDER_ID || 'SmartTrolley';

    if (atApiKey && atUsername) {
      const atEndpoint =
        atUsername.toLowerCase() === 'sandbox'
          ? 'https://api.sandbox.africastalking.com/version1/messaging'
          : 'https://api.africastalking.com/version1/messaging';

      const formParams = new URLSearchParams({
        username: atUsername,
        to: formattedPhone,
        message: messageText
      });

      if (atSenderId && atUsername.toLowerCase() !== 'sandbox') {
        formParams.append('from', atSenderId);
      }

      const atRes = await fetch(atEndpoint, {
        method: 'POST',
        headers: {
          apiKey: atApiKey,
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: formParams.toString()
      });

      const atData = await atRes.json();
      const recipient = atData?.SMSMessageData?.Recipients?.[0];

      if (
        !atRes.ok ||
        (recipient && recipient.statusCode !== 101 && recipient.status !== 'Success')
      ) {
        throw new Error(
          recipient?.status ||
            atData?.SMSMessageData?.Message ||
            "Africa's Talking SMS delivery failed."
        );
      }

      return res.status(200).json({
        ok: true,
        provider: 'africastalking',
        senderName: atSenderId,
        phone: formattedPhone,
        otpCode
      });
    }

    // 2. Twilio Real SMS API (Supports Alphanumeric Sender ID "SmartTrolley" in Kenya)
    const twilioSid = process.env.TWILIO_ACCOUNT_SID;
    const twilioToken = process.env.TWILIO_AUTH_TOKEN;
    const twilioFrom = process.env.TWILIO_SENDER_ID || process.env.TWILIO_PHONE_NUMBER;

    if (twilioSid && twilioToken && twilioFrom) {
      const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
      const twBody = new URLSearchParams({
        To: formattedPhone,
        From: twilioFrom,
        Body: messageText
      });

      const twRes = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: twBody.toString()
        }
      );

      const twData = await twRes.json();
      if (!twRes.ok) {
        throw new Error(twData?.message || 'Twilio SMS delivery failed.');
      }

      return res.status(200).json({
        ok: true,
        provider: 'twilio',
        senderName: twilioFrom,
        phone: formattedPhone,
        otpCode
      });
    }

    return res.status(503).json({
      ok: false,
      error:
        'Real SMS gateway is not configured yet. Add AFRICASTALKING_API_KEY & AFRICASTALKING_USERNAME (or Twilio keys) in Vercel Environment Variables.'
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || 'Failed to send real SMS verification code.'
    });
  }
}