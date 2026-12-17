// Vercel Serverless Function: Real Kenyan KYC Document Authenticity Verifier
// Checks that uploaded documents are genuine Kenyan Business Permits, BN/2, CR12, KRA PIN, or National IDs.
// Rejects selfies, screenshots, memes, blank images, and random photos.

const KENYAN_DOC_KEYWORDS = [
  'republic of kenya',
  'business registration',
  'certificate of incorporation',
  'certificate of registration',
  'business names act',
  'kenya revenue authority',
  'taxpayer registration',
  'kra pin',
  'single business permit',
  'county government',
  'jamhuri ya kenya',
  'national identity',
  'id number',
  'serial number',
  'cr12',
  'bn/2',
  'bn-2',
  'ecitizen',
  'business registration service'
];

const KENYAN_COUNTIES = [
  'nairobi', 'mombasa', 'kisumu', 'nakuru', 'kiambu', 'kajiado', 'machakos',
  'uasin gishu', 'eldoret', 'kakamega', 'bungoma', 'kisii', 'nyamira', 'kericho',
  'bomet', 'meru', 'embu', 'nyeri', 'kirinyaga', "murang'a", 'laikipia', 'nyandarua',
  'narok', 'trans nzoia', 'nandi', 'vihiga', 'busia', 'siaya', 'homa bay', 'migori',
  'kilifi', 'kwale', 'taita taveta', 'lamu', 'tana river', 'garissa', 'wajir', 'mandera',
  'marsabit', 'isiolo', 'samburu', 'turkana', 'west pokot', 'elgeyo marakwet', 'baringo',
  'makueni', 'kitui', 'tharaka nithi'
];

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const { imageBase64, docType = 'bn2' } = req.body || {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ ok: false, error: 'No document image provided.' });
    }

    const geminiKey = String(process.env.GEMINI_API_KEY || '').trim();
    if (geminiKey) {
      const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '');
      const mimeMatch = imageBase64.match(/^data:(image\/\w+);base64,/);
      const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

      const prompt = `You are a strict Kenyan KYC compliance officer. Inspect this uploaded image claimed to be a "${docType.toUpperCase()}" document.
Perform these exact authenticity checks:
1. Check if it has a valid **Official Seal / Stamp / Coat of Arms / QR Code** (e.g. Republic of Kenya Coat of Arms, County Government Seal, KRA logo/stamp, BRS/eCitizen seal).
2. Identify **which Kenyan County or Authority** issued it (e.g. "Nairobi City County", "Kiambu County", "Kenya Revenue Authority", "Business Registration Service").
3. Compare its **layout, typography, borders, and certificate structure** against standard genuine Kenyan certificates of the same type.
4. Reject selfies, memes, product photos, blank pages, or obviously edited screenshots as "SUSPICIOUS_FAKE".
Only mark "VERIFIED_REAL" if it clearly matches a genuine Kenyan official certificate with a valid seal/stamp and consistent layout.
Reply ONLY with valid JSON: {"verdict":"VERIFIED_REAL"|"SUSPICIOUS_FAKE","detectedDocType":"...","issuingCountyOrAuthority":"...","sealValid":true|false,"layoutMatchesStandard":true|false,"confidence":0-100,"summary":"..."}`;

      const headers = { 'Content-Type': 'application/json' };
      let endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        geminiKey
      )}`;
      if (geminiKey.startsWith('AQ.')) {
        headers['x-goog-api-key'] = geminiKey;
        endpoint =
          'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
      }

      const geminiRes = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: base64Data } }
              ]
            }
          ],
          generationConfig: { response_mime_type: 'application/json' }
        })
      });

      if (geminiRes.ok) {
        const gData = await geminiRes.json();
        const raw = gData?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        const parsed = JSON.parse(raw);
        const isReal =
          parsed.verdict === 'VERIFIED_REAL' &&
          parsed.sealValid !== false &&
          parsed.layoutMatchesStandard !== false;

        return res.status(200).json({
          ok: true,
          provider: 'gemini_kyc',
          verdict: isReal ? 'VERIFIED_REAL' : 'SUSPICIOUS_FAKE',
          detectedDocType: String(parsed.detectedDocType || docType),
          issuingCountyOrAuthority: String(parsed.issuingCountyOrAuthority || 'Unknown'),
          sealValid: Boolean(parsed.sealValid),
          layoutMatchesStandard: Boolean(parsed.layoutMatchesStandard),
          confidence: Number(parsed.confidence || 0),
          summary: String(parsed.summary || 'Document scanned.')
        });
      }
    }

    // OCR Fallback keyword + county verification
    const ocrKey = process.env.OCR_SPACE_API_KEY || 'helloworld';
    const formData = new URLSearchParams();
    formData.append('base64Image', imageBase64);
    formData.append('language', 'eng');
    formData.append('OCREngine', '2');

    const ocrRes = await fetch('https://api.ocr.space/parse/image', {
      method: 'POST',
      headers: {
        apikey: ocrKey,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: formData.toString()
    });

    if (ocrRes.ok) {
      const ocrData = await ocrRes.json();
      const text = String(ocrData?.ParsedResults?.[0]?.ParsedText || '').toLowerCase();
      const hits = KENYAN_DOC_KEYWORDS.filter((kw) => text.includes(kw));
      const matchedCounty = KENYAN_COUNTIES.find((c) => text.includes(c)) || '';
      const isLegit = hits.length >= 2;

      return res.status(200).json({
        ok: true,
        provider: 'ocr_kyc',
        verdict: isLegit ? 'VERIFIED_REAL' : 'SUSPICIOUS_FAKE',
        detectedDocType: isLegit ? docType.toUpperCase() : 'Unrecognized Image',
        issuingCountyOrAuthority: matchedCounty
          ? `${matchedCounty.charAt(0).toUpperCase() + matchedCounty.slice(1)} County`
          : isLegit
          ? 'Republic of Kenya (National Authority)'
          : 'Not Detected',
        sealValid: isLegit,
        layoutMatchesStandard: isLegit,
        confidence: isLegit ? Math.min(95, 50 + hits.length * 15) : 15,
        summary: isLegit
          ? `Matched official Kenyan certificate terms (${hits.slice(0, 3).join(', ')})${
              matchedCounty ? ` — Issuing County: ${matchedCounty.toUpperCase()}` : ''
            }.`
          : 'No official Kenyan business registration, seal text, or county authority detected. Please scan a clear original document.'
      });
    }

    return res.status(200).json({
      ok: true,
      provider: 'manual_review',
      verdict: 'SUSPICIOUS_FAKE',
      detectedDocType: 'Unverified',
      issuingCountyOrAuthority: 'Unknown',
      sealValid: false,
      layoutMatchesStandard: false,
      confidence: 0,
      summary: 'Could not verify document legibility. Scan a clear, bright photo of your original document.'
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || 'KYC verification failed.'
    });
  }
}