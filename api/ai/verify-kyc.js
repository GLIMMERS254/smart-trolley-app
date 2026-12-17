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
  'bn-2'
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
Determine if it is a genuine official Kenyan document (Republic of Kenya BN/2 Business Registration, CR12, Certificate of Incorporation, KRA PIN Certificate, County Single Business Permit, or Kenyan National ID).
If it is a selfie, random photo, meme, blank page, product photo, or edited screenshot, mark verdict as "SUSPICIOUS_FAKE".
Only mark "VERIFIED_REAL" if it clearly looks like a real, legible official document.
Reply ONLY with valid JSON: {"verdict":"VERIFIED_REAL"|"SUSPICIOUS_FAKE","detectedDocType":"...","confidence":0-100,"summary":"..."}`;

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
        return res.status(200).json({
          ok: true,
          provider: 'gemini_kyc',
          verdict: parsed.verdict === 'VERIFIED_REAL' ? 'VERIFIED_REAL' : 'SUSPICIOUS_FAKE',
          detectedDocType: String(parsed.detectedDocType || docType),
          confidence: Number(parsed.confidence || 0),
          summary: String(parsed.summary || 'Document scanned.')
        });
      }
    }

    // OCR Fallback keyword verification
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
      const isLegit = hits.length >= 2;

      return res.status(200).json({
        ok: true,
        provider: 'ocr_kyc',
        verdict: isLegit ? 'VERIFIED_REAL' : 'SUSPICIOUS_FAKE',
        detectedDocType: isLegit ? docType.toUpperCase() : 'Unrecognized Image',
        confidence: isLegit ? Math.min(95, 50 + hits.length * 15) : 15,
        summary: isLegit
          ? `Matched official Kenyan document terms (${hits.slice(0, 3).join(', ')}).`
          : 'No official Kenyan business registration or ID text detected. Please upload a clear original document.'
      });
    }

    return res.status(200).json({
      ok: true,
      provider: 'manual_review',
      verdict: 'SUSPICIOUS_FAKE',
      detectedDocType: 'Unverified',
      confidence: 0,
      summary: 'Could not verify document legibility. Upload a clear, bright photo of your original document.'
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || 'KYC verification failed.'
    });
  }
}