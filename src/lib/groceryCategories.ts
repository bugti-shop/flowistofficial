// Shared grocery aisle detection for Tasks and legacy grocery imports. Pure so it can be tested.
export const DEFAULT_GROCERY_CATEGORIES = ['Produce', 'Dairy', 'Bakery', 'Meat & Fish', 'Pantry', 'Frozen', 'Drinks', 'Snacks', 'Household', 'Personal Care', 'Other'];

const KEYWORDS: Record<string, string[]> = {
  Produce: ['apple', 'banana', 'orange', 'tomato', 'potato', 'onion', 'garlic', 'lettuce', 'spinach', 'carrot', 'cucumber', 'lemon', 'mango', 'grape', 'fruit', 'vegetable', 'avocado', 'pepper', 'ginger', 'berries', 'strawberry', 'strawberries', 'seb', 'sabzi'],
  Dairy: ['milk', 'egg', 'cheese', 'butter', 'yogurt', 'yoghurt', 'cream', 'dahi', 'doodh', 'paneer', 'anda'],
  Bakery: ['bread', 'bun', 'cake', 'croissant', 'bagel', 'roti', 'naan', 'muffin'],
  'Meat & Fish': ['chicken', 'beef', 'mutton', 'fish', 'meat', 'salmon', 'tuna', 'shrimp', 'turkey', 'lamb', 'gosht', 'machli'],
  Pantry: ['rice', 'flour', 'atta', 'sugar', 'salt', 'oil', 'pasta', 'lentil', 'daal', 'dal', 'beans', 'spice', 'sauce', 'honey', 'tea', 'coffee', 'cereal', 'oats', 'ketchup', 'chawal'],
  Frozen: ['frozen', 'ice cream', 'peas'],
  Drinks: ['water', 'juice', 'soda', 'cola', 'pepsi', 'coke'],
  Snacks: ['chips', 'biscuit', 'cookie', 'chocolate', 'nuts', 'crackers'],
  Household: ['detergent', 'soap', 'tissue', 'paper towel', 'bleach', 'dish', 'trash bag', 'cleaner', 'sponge'],
  'Personal Care': ['shampoo', 'toothpaste', 'toothbrush', 'conditioner', 'lotion', 'deodorant', 'razor', 'facewash'],
};

const escapePattern = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasKeyword = (text: string, keyword: string) => {
  const suffix = /(?:berry|berries|strawberry|strawberries)/i.test(keyword) ? '' : '(?:s|es)?';
  return new RegExp(`(?:^|[^a-z0-9])${escapePattern(keyword)}${suffix}(?=$|[^a-z0-9])`, 'i').test(text);
};

/** Null distinguishes ordinary tasks from an unknown grocery item, which uses Other. */
export const findGroceryCategory = (name: string): string | null => {
  for (const [category, words] of Object.entries(KEYWORDS)) {
    if (words.some(word => hasKeyword(name, word))) return category;
  }
  return null;
};

export const detectGroceryCategory = (name: string): string => findGroceryCategory(name) ?? 'Other';

/** "2 dabba Milk" / "Milk x2" → quantity + name. Comma-separated input yields several items. */
export const parseGroceryInput = (input: string): { name: string; quantity: string }[] =>
  input.split(',').map(s => s.trim()).filter(Boolean).map(s => {
    const lead = s.match(/^(\d+(?:\.\d+)?\s*(?:kg|g|l|ml|lb|oz|pcs|dozen|pack|packet|carton|box|bag|bottle|dabba|dabbay)?)\s+(.+)$/i);
    if (lead) return { quantity: lead[1].trim(), name: lead[2].trim() };
    const tail = s.match(/^(.+?)\s*[x×]\s*(\d+)$/i);
    if (tail) return { quantity: tail[2], name: tail[1].trim() };
    return { quantity: '', name: s };
  });
