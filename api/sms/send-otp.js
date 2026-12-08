// Vercel Serverless Function: Kenyan SMS OTP Sender (Africa's Talking / Twilio + Sandbox Fallback)
// Normalizes +254 / 07 / 01 numbers and sends a 6-digit verification code via SMS.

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
    const messageText = `Smart Trolley Kenya: Your ${
      purpose === 'reset_pin' ? 'PIN reset' : 'verification'
    } code is ${otpCode}. Valid for 10 minutes.`;

    // Option 1: Africa's Talking SMS API (Popular in Kenya)
    const atApiKey = process.env.AFRICASTALKING_API_KEY;
    const atUsername = process.env.AFRICASTALKING_USERNAME || 'sandbox';
    const atSenderId = process.env.AFRICASTALKING_SENDER_ID || '';

    if (atApiKey) {
      const atEndpoint =
        atUsername === 'sandbox'
          ? 'https://api.sandbox.africastalking.com/version1/messaging'
          : 'https://api.africastalking.com/version1/messaging';

      const formParams = new URLSearchParams({
        username: atUsername,
        to: formattedPhone,
        message: messageText
      });
      if (atSenderId) formParams.append('from', atSenderId);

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
      if (!atRes.ok) {
        throw new Error(atData?.SMSMessageData?.Message || "Africa's Talking SMS failed.");
      }

      return res.status(200).json({
        ok: true,
        provider: 'africastalking',
        phone: formattedPhone,
        otpCode
      });
    }

    // Option 2: Twilio SMS API
    const twilioSid = process.env.TWILIO_ACCOUNT_SID;
    const twilioToken = process.env.TWILIO_AUTH_TOKEN;
    const twilioFrom = process.env.TWILIO_PHONE_NUMBER;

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
        throw new Error(twData?.message || 'Twilio SMS failed.');
      }

      return res.status(200).json({
        ok: true,
        provider: 'twilio',
        phone: formattedPhone,
        otpCode
      });
    }

    // Option 3: Instant Sandbox Demo Fallback (Works immediately with zero paid SMS credits)
    return res.status(200).json({
      ok: true,
      provider: 'sandbox_instant',
      phone: formattedPhone,
      otpCode,
      note: 'Add AFRICASTALKING_API_KEY or TWILIO_ACCOUNT_SID in Vercel for live carrier SMS delivery.'
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || 'Failed to send SMS verification code.'
    });
  }
}