export const ACCENT_THEMES = [
  ['crimson', 'Crimson Red', '#DB252D', '#F87171'],
  ['mocha', 'Mocha Brown', '#795548', '#A1887F'],
  ['cinnamon', 'Cinnamon / Caramel', '#8D5B4C', '#BCAAA4'],
  ['terracotta', 'Warm Terracotta', '#C85A32', '#E07A5F'],
  ['sandstone', 'Sandstone / Taupe', '#8C7A6B', '#BFAFA2'],
  ['espresso', 'Espresso Dark', '#4A3525', '#9C826B'],
  ['walnut', 'Walnut Wood', '#5C4033', '#A88B79'],
  ['hazelnut', 'Hazelnut / Pecan', '#966F53', '#C4A482'],
  ['sienna', 'Burnt Sienna', '#A0522D', '#CD853F'],
  ['cashmere', 'Warm Cashmere', '#857064', '#B8A69C'],
  ['nordic', 'Nordic Navy', '#2B4C7E', '#6B9AC4'],
  ['cobalt', 'Cobalt Blue', '#2563EB', '#60A5FA'],
  ['pacific', 'Pacific Cyan', '#0EA5E9', '#38BDF8'],
  ['teal', 'Deep Teal', '#0D766E', '#2DD4BF'],
  ['oxford', 'Oxford Royal Navy', '#1E3A8A', '#93C5FD'],
  ['indigo', 'Royal Indigo', '#3730A3', '#A5B4FC'],
  ['sage', 'Sage Green', '#5F8575', '#8AB5A3'],
  ['emerald', 'Emerald Forest', '#15803D', '#4ADE80'],
  ['olive', 'Olive Moss', '#606C38', '#A3B18A'],
  ['pine', 'Deep Pine / Evergreen', '#064E3B', '#6EE7B7'],
  ['matcha', 'Matcha Latte', '#658354', '#9BC184'],
  ['eucalyptus', 'Eucalyptus Mint', '#2D7A6E', '#5EEAD4'],
  ['amber', 'Amber Gold', '#D97706', '#FBBF24'],
  ['persimmon', 'Sunset Persimmon', '#EA580C', '#FB923C'],
  ['honey', 'Apricot / Honey', '#C2672E', '#FDBA74'],
  ['lavender', 'Lavender Slate', '#7C6DAF', '#A799E2'],
  ['plum', 'Midnight Plum', '#581C87', '#C084FC'],
  ['mulberry', 'Mulberry Wine', '#7E22CE', '#D8B4FE'],
  ['rosewood', 'Muted Clay / Rosewood', '#9E6B70', '#CFA0A6'],
  ['khaki', 'Vintage Khaki', '#7A7558', '#B0AA86'],
  ['storm', 'Storm Slate', '#475569', '#94A3B8'],
  ['monochrome', 'Monochrome Obsidian', '#4B5563', '#9CA3AF'],
  ['scarlet', 'Scarlet', '#E90201', '#FF7770'],
  ['golden-wheat', 'Golden Wheat', '#E4B960', '#EAC984'],
  ['pebble', 'Pebble Grey', '#9E9B95', '#B5B2AD'],
  ['brick', 'Brick Red', '#C4291F', '#E87970'],
  ['cocoa', 'Cocoa', '#69584B', '#AA9686'],
  ['pistachio', 'Pistachio', '#B7D664', '#C5DE85'],
  ['coral-pink', 'Coral Pink', '#F6908F', '#F8ACAB'],
  ['denim-slate', 'Denim Slate', '#708098', '#A0ADC1'],
  ['poppy', 'Poppy Red', '#D34D47', '#E98C88'],
  ['lime-leaf', 'Lime Leaf', '#ADD357', '#C0DE7D'],
  ['mushroom', 'Mushroom Brown', '#6C5C54', '#AD9B91'],
  ['lichen', 'Lichen', '#ADAC5F', '#C5C486'],
  ['lemon', 'Lemon Yellow', '#F2E496', '#F5EAB0'],
  ['stone', 'Stone Grey', '#83807D', '#B3AFAB'],
  ['antique-gold', 'Antique Gold', '#BFA959', '#D7C584'],
  ['spring-lime', 'Spring Lime', '#ACD94A', '#C1E478'],
  ['cornflower', 'Cornflower Blue', '#6EA3F4', '#99BFF8'],
  ['bronze-olive', 'Bronze Olive', '#4E4128', '#A49873'],
  ['blue-smoke', 'Blue Smoke', '#6B7E83', '#A0B3B8'],
  ['vermilion', 'Vermilion', '#CB3832', '#E9817C'],
  ['pear', 'Pear Green', '#A9C14B', '#C2D57B'],
  ['burgundy', 'Burgundy', '#4A0B16', '#BF6476'],
  ['lake-blue', 'Lake Blue', '#3E6FC2', '#88ACEC'],
] as const;

export type AccentThemeId = typeof ACCENT_THEMES[number][0];
export const DEFAULT_ACCENT: AccentThemeId = 'crimson';
export const normalizeAccent = (id: unknown): AccentThemeId =>
  ACCENT_THEMES.find(theme => theme[0] === id)?.[0] ?? DEFAULT_ACCENT;

// Resolve legacy brand-red folder/section colors at display time, never rewrite saved colors or ink.
export const brandColor = (color?: string): string =>
  !color || color.toLowerCase() === '#db252d' ? 'hsl(var(--primary))' : color;
export const brandTint = (color: string | undefined, opacity = 0.1): string =>
  `color-mix(in srgb, ${brandColor(color)} ${opacity * 100}%, transparent)`;

// Only brand roles are mapped; priority, destructive and warning tokens are untouched.
export const applyAccent = (id: AccentThemeId) => {
  const root = document.documentElement;
  root.dataset.accent = id;
  root.style.setProperty('--primary', 'var(--brand-primary)');
  root.style.setProperty('--primary-dark', 'var(--brand-primary-dark)');
  root.style.setProperty('--primary-darker', 'var(--brand-primary-darker)');
  root.style.setProperty('--primary-foreground', 'var(--brand-primary-foreground)');
  root.style.setProperty('--sidebar-primary', 'var(--brand-primary)');
  root.style.setProperty('--sidebar-primary-foreground', 'var(--brand-primary-foreground)');
};