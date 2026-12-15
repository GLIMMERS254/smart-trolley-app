// Vercel Serverless Function: Real Product Photo Vision & Label OCR Analyzer
// Detects Brand + Product Name, Pack Quantity/Size, and General Commodity Category ("Rice", "Beans", "Tissue Papers", etc. — NOT brand names).

function classifyGeneralCommodity(text = '') {
  const lower = String(text || '').toLowerCase();
  if (!lower.trim()) return '';
  if (/\b(?:rice|mchele|pishori|biryani|basmati|bismati|sindano|daawat|pearl)\b/.test(lower)) {
    return 'Rice';
  }
  if (/\b(?:beans?|maharagwe|rosecoco|nyayo|wairimu|yellow\s*beans|red\s*kidney)\b/.test(lower)) {
    return 'Beans';
  }
  if (/\b(?:green\s*grams?|ndengu|lentils?|kamande|peas|njahi)\b/.test(lower)) {
    return 'Lentils & Green Grams';
  }
  if (/\b(?:tissue|toilet\s*paper|serviette|paper\s*towel|hanan|hannan|toilex|rosy)\b/.test(lower)) {
    return 'Tissue Papers';
  }
  if (/\b(?:cooking\s*oil|elianto|fresh\s*fri|rina|salit|mafuta|vegetable\s*oil|sunflower\s*oil)\b/.test(lower)) {
    return 'Cooking Oil';
  }
  if (/\b(?:maize\s*flour|maize\s*meal|soko|pembe|jogoo|hostess|unga\s*wa\s*ugali)\b/.test(lower)) {
    return 'Maize Flour';
  }
  if (/\b(?:wheat\s*flour|chapati\s*flour|exe|ajab|atta|baking\s*flour)\b/.test(lower)) {
    return 'Wheat Flour';
  }
  if (/\b(?:sugar|sukari|kabras|mumias|butali|nzoia)\b/.test(lower)) {
    return 'Sugar';
  }
  if (/\b(?:salt|chumvi|kensalt|kaysalt)\b/.test(lower)) {
    return 'Salt';
  }
  if (/\b(?:milk|maziwa|brookside|tuzo|ilama|fresh\s*milk|lala)\b/.test(lower)) {
    return 'Milk';
  }
  if (/\b(?:bread|mkate|supaloaf|broadways|festive)\b/.test(lower)) {
    return 'Bread';
  }
  if (/\b(?:tea|majani|ketepa|fahari|coffee|nescafe|dormans)\b/.test(lower)) {
    return 'Tea & Coffee';
  }
  if (/\b(?:soda|juice|water|minute\s*maid|del\s*monte|dasani|keringet|aquamist)\b/.test(lower)) {
    return 'Beverages & Water';
  }
  if (/\b(?:soap|detergent|omo|ariel|sunlight|jamaa|menengai|bleach|jik|persil|toss)\b/.test(lower)) {
    return 'Soaps & Detergents';
  }
  if (/\b(?:phone|charger|cable|earphone|airpod|laptop|tv|speaker|battery|bulb|extension)\b/.test(lower)) {
    return 'Electronics';
  }
  if (/\b(?:shoe|sneaker|shirt|dress|trouser|jacket|bag|skirt|blouse)\b/.test(lower)) {
    return 'Clothing & Shoes';
  }
  return '';
}

function extractProductAndQuantityFromText(rawText = '') {
  const cleanLines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 1);

  const fullText = cleanLines.join(' ');
  if (!fullText) {
    return { productName: '', quantitySize: '', category: '', rawText: '' };
  }

  const qtyRegex =
    /(\b\d+(?:\.\d+)?\s*(?:rolls?\s*pack|rolls?|pack|pcs|pieces|kg|kgs|g|gm|grams|l|ltr|litres|liters|ml|crate|box|bale|tray|dozen|bag|sack|sheets|ply)s?\b|\b(?:single\s*(?:pack|roll)|family\s*pack|jumbo\s*pack)\b)/i;
  const qtyMatch = fullText.match(qtyRegex);
  const quantitySize = qtyMatch
    ? qtyMatch[1].replace(/\s+/g, ' ').trim().replace(/^./, (c) => c.toUpperCase())
    : '';

  const candidateLines = cleanLines
    .filter(
      (line) =>
        /[a-zA-Z]{3,}/.test(line) &&
        !/^(?:net\s*wt|exp|mfg|batch|barcode|ingredients)/i.test(line)
    )
    .slice(0, 3);

  let productName = candidateLines.join(' ').replace(/\s+/g, ' ').trim();
  if (quantitySize) {
    productName = productName
      .replace(new RegExp(quantitySize.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '')
      .trim();
  }
  productName = productName
    .split(' ')
    .slice(0, 5)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');

  const generalCat = classifyGeneralCommodity(`${productName} ${fullText}`);

  return {
    productName,
    quantitySize,
    category: generalCat,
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

    const geminiKey = String(process.env.GEMINI_API_KEY || '').trim();
    if (geminiKey) {
      const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '');
      const mimeMatch = imageBase64.match(/^data:(image\/\w+);base64,/);
      const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

      const geminiPayload = {
        contents: [
          {
            parts: [
              {
                text: 'Look at this Kenyan shop product photo. Identify: 1) "productName": the full Brand + Product Name (e.g. "Daawat Basmati Rice", "Rosecoco Beans", "Hanan Tissue Paper"), 2) "quantitySize": the Pack Size / Quantity visible (e.g. "5kg", "1kg", "10 Rolls Pack", "2 Litres"), and 3) "category": ONLY the general commodity type—NEVER a brand name—such as "Rice", "Beans", "Tissue Papers", "Cooking Oil", "Maize Flour", "Wheat Flour", "Sugar", "Milk", "Soaps & Detergents", "Tea & Coffee", "Beverages & Water", "Electronics", or "Clothing & Shoes". Reply ONLY with valid JSON: {"productName":"...","quantitySize":"...","category":"..."}'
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
      };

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
        body: JSON.stringify(geminiPayload)
      });

      if (geminiRes.ok) {
        const gData = await geminiRes.json();
        const rawJsonText = gData?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        const parsed = JSON.parse(rawJsonText);
        const pName = String(parsed.productName || '').trim();
        const qSize = String(parsed.quantitySize || '').trim();
        const rawCat = String(parsed.category || '').trim();
        const generalCat = classifyGeneralCommodity(`${pName} ${rawCat}`) || rawCat;

        if (pName || qSize) {
          return res.status(200).json({
            ok: true,
            provider: 'gemini_vision',
            productName: pName,
            quantitySize: qSize,
            category: generalCat
          });
        }
      }
    }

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
          category: extracted.category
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