// Aisle detection for the Grocery list. Pure so it can be tested.
export const DEFAULT_GROCERY_CATEGORIES = ['Produce', 'Dairy', 'Bakery', 'Meat & Fish', 'Pantry', 'Frozen', 'Drinks', 'Snacks', 'Household', 'Personal Care', 'Other'];

const KEYWORDS: Record<string, string[]> = {
  Produce: ['apple', 'banana', 'orange', 'tomato', 'potato', 'onion', 'garlic', 'lettuce', 'spinach', 'carrot', 'cucumber', 'lemon', 'mango', 'grape', 'fruit', 'vegetable', 'avocado', 'pepper', 'ginger', 'berries', 'strawberr'],
  Dairy: ['milk', 'egg', 'cheese', 'butter', 'yogurt', 'yoghurt', 'cream', 'dahi', 'paneer'],
  Bakery: ['bread', 'bun', 'cake', 'croissant', 'bagel', 'roti', 'naan', 'muffin'],
  'Meat & Fish': ['chicken', 'beef', 'mutton', 'fish', 'meat', 'salmon', 'tuna', 'shrimp', 'turkey', 'lamb'],
  Pantry: ['rice', 'flour', 'atta', 'sugar', 'salt', 'oil', 'pasta', 'lentil', 'daal', 'dal', 'beans', 'spice', 'sauce', 'honey', 'tea', 'coffee', 'cereal', 'oats', 'ketchup'],
  Frozen: ['frozen', 'ice cream', 'peas'],
  Drinks: ['water', 'juice', 'soda', 'cola', 'pepsi', 'coke'],
  Snacks: ['chips', 'biscuit', 'cookie', 'chocolate', 'nuts', 'crackers'],
  Household: ['detergent', 'soap', 'tissue', 'paper towel', 'bleach', 'dish', 'trash bag', 'cleaner', 'sponge'],
  'Personal Care': ['shampoo', 'toothpaste', 'toothbrush', 'conditioner', 'lotion', 'deodorant', 'razor', 'facewash'],
};

export const detectGroceryCategory = (name: string): string => {
  const n = name.toLowerCase();
  for (const [cat, words] of Object.entries(KEYWORDS)) if (words.some(w => n.includes(w))) return cat;
  return 'Other';
};

/** "2 kg Milk" / "Milk x2" → quantity + name. Comma-separated input yields several items. */
export const parseGroceryInput = (input: string): { name: string; quantity: string }[] =>
  input.split(',').map(s => s.trim()).filter(Boolean).map(s => {
    const lead = s.match(/^(\d+(?:\.\d+)?\s*(?:kg|g|l|ml|lb|oz|pcs|dozen|pack)?)\s+(.+)$/i);
    if (lead) return { quantity: lead[1].trim(), name: lead[2].trim() };
    const tail = s.match(/^(.+?)\s*[x×]\s*(\d+)$/i);
    if (tail) return { quantity: tail[2], name: tail[1].trim() };
    return { quantity: '', name: s };
  });
