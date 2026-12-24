const CATEGORY_RULES = [
  ['Rice', /\b(rice|mchele|pishori|biryani|basmati|bismati|sindano|daawat|pearl)\b/i],
  ['Beans & Pulses', /\b(beans?|maharagwe|rosecoco|nyayo|wairimu|ndengu|green grams?|lentils?|kamande|peas|njahi|chickpeas?)\b/i],
  ['Flour & Baking', /\b(flour|atta|baking|yeast|baking powder|cake mix)\b/i],
  ['Cereals & Grains', /\b(maize|corn|wheat|oats?|barley|millet|sorghum|cereal|porridge|grain|unga)\b/i],
  ['Sugar, Salt & Spices', /\b(sugar|sukari|salt|chumvi|spice|masala|seasoning|pepper|cinnamon|turmeric|pilau)\b/i],
  ['Cooking Oil & Fats', /\b(cooking oil|vegetable oil|sunflower oil|olive oil|mafuta|elianto|rina|salit|margarine|butter)\b/i],
  ['Milk, Dairy & Eggs', /\b(milk|maziwa|brookside|tuzo|ilara|lala|yogh?urt|cheese|cream|egg|mayai)\b/i],
  ['Meat & Seafood', /\b(beef|nyama|chicken|kuku|pork|goat|mutton|fish|seafood|sausage|bacon|mince)\b/i],
  ['Fresh Produce', /\b(fruit|vegetable|tomato|nyanya|onion|kitunguu|potato|viazi|banana|ndizi|mango|avocado|sukuma|spinach|cabbage|carrot|orange|lemon)\b/i],
  ['Bread & Bakery', /\b(bread|mkate|loaf|bakery|biscuit|cookie|cake|pastry|doughnut|mandazi)\b/i],
  ['Tea & Coffee', /\b(tea|majani|coffee|chai|ketepa|fahari|nescafe|dormans)\b/i],
  ['Beverages & Water', /\b(soda|juice|water|drink|beverage|minute maid|del monte|dasani|keringet|aquamist|energy drink)\b/i],
  ['Household Cleaning', /\b(soap|detergent|omo|ariel|sunlight|jamaa|menengai|bleach|jik|persil|toss|cleaner|disinfectant|fabric softener)\b/i],
  ['Paper & Tissue', /\b(tissue|toilet paper|serviette|paper towel|hanan|hannan|toilex|rosy|napkin)\b/i],
  ['Personal Care & Beauty', /\b(shampoo|toothpaste|toothbrush|lotion|deodorant|skincare|makeup|cosmetic|sanitary|perfume|hair care|razor)\b/i],
  ['Baby & Maternity', /\b(diaper|nappy|baby|infant|formula|wipes|maternity)\b/i],
  ['Pet Supplies', /\b(pet|dog food|cat food|puppy|kitten|bird feed|fish food)\b/i],
  ['Health & Wellness', /\b(medicine|vitamin|supplement|first aid|medical|health|wellness|pain relief)\b/i],
  ['Phones & Accessories', /\b(phone|smartphone|mobile|charger|cable|earphone|airpod|case|screen protector)\b/i],
  ['Computers & Electronics', /\b(laptop|computer|tablet|television|tv|speaker|headphone|camera|printer|router|electronics)\b/i],
  ['Home Appliances', /\b(fridge|refrigerator|cook(er|ing)?|microwave|blender|iron|kettle|fan|vacuum|washing machine|appliance)\b/i],
  ['Clothing & Shoes', /\b(shoe|sneaker|shirt|dress|trouser|jacket|bag|skirt|blouse|clothing|clothes|sandal|boot)\b/i],
  ['Home, Kitchen & Furniture', /\b(kitchen|cookware|utensil|plate|cup|mattress|furniture|chair|table|sofa|bedding|curtain|decor)\b/i],
  ['Books, Toys & Stationery', /\b(book|toy|game|stationery|pen|pencil|notebook|school|puzzle)\b/i],
  ['Sports & Outdoors', /\b(sport|fitness|exercise|gym|football|soccer|outdoor|camping|bicycle|bike)\b/i],
  ['Garden & Home Improvement', /\b(garden|plant|seed|fertilizer|tool|paint|hardware|building|construction|plumbing)\b/i],
  ['Automotive', /\b(car|automotive|motorcycle|vehicle|tyre|tire|oil filter|spare part|motorbike)\b/i]
];

export const PRODUCT_CATEGORIES = [
  ...CATEGORY_RULES.map(([category]) => category),
  'General Items'
];

export function getProductCategory(product = {}) {
  const text = [
    product.name,
    product.brand,
    product.variant,
    product.description,
    product.conversionNote,
    product.productCategory
  ]
    .filter(Boolean)
    .join(' ');

  for (const [category, pattern] of CATEGORY_RULES) {
    if (pattern.test(text)) return category;
  }

  return String(product.productCategory || 'General Items').trim() || 'General Items';
}

export function getProductSearchText(product = {}) {
  return [
    product.name,
    product.brand,
    product.variant,
    product.description,
    product.conversionNote,
    product.discountReason,
    product.productCategory,
    ...(product.sizeTiers || []).map((tier) => tier?.size)
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}
