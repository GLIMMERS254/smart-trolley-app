// Vercel Serverless Function: Real Product Photo Vision & Label OCR Analyzer
// Reads printed brand name, product name, and pack size/quantity directly from uploaded product photos.

function extractProductAndQuantityFromText(rawText = '') {
  const cleanLines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 1);

  const fullText = cleanLines.join(' ');
  if (!fullText) {
    return { productName: '', quantitySize: '', category: '', rawText: '' };
  }

  // Detect quantity / pack size printed on the label (e.g., "10 Rolls", "4 Pack", "2 Litres", "500g", "1 Kg")
  const qtyRegex =
    /(\b\d+(?:\.\d+)?\s*(?:rolls?\s*pack|rolls?|pack|pcs|pieces|kg|kgs|g|gm|grams|l|ltr|litres|liters|ml|crate|box|bale|tray|dozen|bag|sack|sheets|ply)s?\b|\b(?:single\s*(?:pack|roll)|family\s*pack|jumbo\s*pack)\b)/i;
  const qtyMatch = fullText.match(qtyRegex);
  const quantitySize = qtyMatch
    ? qtyMatch[1].replace(/\s+/g, ' ').trim().replace(/^./, (c) => c.toUpperCase())
    : '';

  // Pick the most prominent brand/product title lines (ignoring pure numbers/barcodes)
  const candidateLines = cleanLines
    .filter((line) => /[a-zA-Z]{3,}/.test(line) && !/^(?:net\s*wt|exp|mfg|batch|barcode|ingredients)/i.test(line))
    .slice(0, 3);

  let productName = candidateLines.join(' ').replace(/\s+/g, ' ').trim();
  if (quantitySize) {
    productName = productName.replace(new RegExp(quantitySize.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '').trim();
  }
  productName = productName
    .split(' ')
    .slice(0, 5)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');

  return {
    productName,
    quantitySize,
    rawText: fullText.slice(0, 300)
  };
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
    const { imageBase64 } = req.body || {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ ok: false, error: 'No image data provided.' });
    }

    // 1. Primary: Google Gemini Vision API (if GEMINI_API_KEY is set in Vercel)
    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
      const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '');
      const mimeMatch = imageBase64.match(/^data:(image\/\w+);base64,/);
      const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: 'Look at this Kenyan shop product photo. Identify the exact Brand + Product Name (e.g. "Hanan Tissue Paper", "Elianto Cooking Oil", "Pishori Rice"), the Pack Size / Quantity visible on the package or count of items (e.g. "10 Rolls Pack", "Single Roll", "2 Litres", "1 Kg"), and the Product Category (e.g. "Tissue Papers", "Cooking Oils & Fats", "Rice & Cereals", "Beverages & Dairy", "Soaps & Detergents", "Electronics & Accessories"). Reply ONLY with valid JSON: {"productName":"...","quantitySize":"...","category":"..."}'
                  },
                  {
                    inline_data: {
                      mime_type: mimeType,
                      data: base64Data
                    }
                  }
                ]
              }
            ],
            generationConfig: {
              response_mime_type: 'application/json'
            }
          })
        }
      );

      if (geminiRes.ok) {
        const gData = await geminiRes.json();
        const rawJsonText = gData?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        const parsed = JSON.parse(rawJsonText);
        if (parsed.productName) {
          return res.status(200).json({
            ok: true,
            provider: 'gemini_vision',
            productName: String(parsed.productName || '').trim(),
            quantitySize: String(parsed.quantitySize || '').trim(),
            category: String(parsed.category || '').trim()
          });
        }
      }
    }

    // 2. Built-in Zero-Config OCR Fallback (Reads text printed on the package even without Gemini key)
    const ocrKey = process.env.OCR_SPACE_API_KEY || 'helloworld';
    const formData = new URLSearchParams();
    formData.append('base64Image', imageBase64);
    formData.append('language', 'eng');
    formData.append('isOverlayRequired', 'false');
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
      const parsedText = ocrData?.ParsedResults?.[0]?.ParsedText || '';
      const extracted = extractProductAndQuantityFromText(parsedText);
      if (extracted.productName || extracted.quantitySize) {
        return res.status(200).json({
          ok: true,
          provider: 'label_ocr',
          productName: extracted.productName,
          quantitySize: extracted.quantitySize,
          category: ''
        });
      }
    }

    return res.status(200).json({
      ok: true,
      provider: 'fallback',
      productName: '',
      quantitySize: '',
      category: ''
    });
  } catch (err) {
    return res.status(200).json({
      ok: true,
      provider: 'fallback',
      productName: '',
      quantitySize: '',
      category: '',
      warning: err.message
    });
  }
}