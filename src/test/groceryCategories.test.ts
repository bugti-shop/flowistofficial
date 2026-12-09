import { describe, it, expect } from 'vitest';
import { detectGroceryCategory, parseGroceryInput } from '@/lib/groceryCategories';
describe('grocery', () => {
  it('groups by aisle', () => {
    expect(['Milk', 'Eggs', 'Apples', 'Shampoo'].map(detectGroceryCategory)).toEqual(['Dairy', 'Dairy', 'Produce', 'Personal Care']);
  });
  it('splits comma list and reads quantity', () => {
    expect(parseGroceryInput('2 kg Rice, Milk x3, Bread')).toEqual([
      { quantity: '2 kg', name: 'Rice' }, { quantity: '3', name: 'Milk' }, { quantity: '', name: 'Bread' }]);
  });
  it('keeps a Roman Urdu pack quantity with the item', () => {
    expect(parseGroceryInput('2 dabba milk')).toEqual([{ quantity: '2 dabba', name: 'milk' }]);
  });
  it('does not match an item inside a different word', () => {
    expect(detectGroceryCategory('milkshake recipe')).toBe('Other');
  });
});
