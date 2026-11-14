export const ACCENT_THEMES = [
  ['crimson', 'Crimson Red', '#DB252D', '#F87171'],
  ['mocha', 'Mocha Brown', '#795548', '#A1887F'],
  ['tomato', 'Tomato Red', '#FF321F', '#FF7A50'],
  ['watermelon', 'Watermelon', '#FF4256', '#FF8A96'],
  ['raspberry', 'Raspberry', '#F40058', '#FCB0CB'],
  ['burgundy', 'Burgundy / Maroon', '#4A0B16', '#BF6476'],
  ['rose', 'Rose', '#C65D87', '#E9A0BA'],
  ['pink', 'Pink', '#F6B5D5', '#F8C8E0'],
  ['hot-pink', 'Hot Pink', '#FF1688', '#FF69B4'],
  ['magenta', 'Magenta / Fuchsia', '#D000D0', '#EF70EF'],
  ['coral', 'Coral', '#FF785A', '#FFA38B'],
  ['salmon', 'Salmon', '#E99E8E', '#F0B8A9'],
  ['peach', 'Peach', '#FFC875', '#FFD9A0'],
  ['persimmon', 'Orange', '#EA580C', '#FB923C'],
  ['gold', 'Gold', '#BF9B30', '#E5C35B'],
  ['yellow', 'Yellow', '#FFE100', '#FFEB57'],
  ['sunflower', 'Sunflower', '#FEC400', '#FED138'],
  ['spring-lime', 'Lime Green', '#ACD94A', '#C1E478'],
  ['emerald', 'Green', '#15803D', '#4ADE80'],
  ['neon-green', 'Neon Green', '#00D756', '#00F060'],
  ['jade', 'Jade Green', '#00C566', '#00C870'],
  ['pine', 'Dark Green', '#064E3B', '#6EE7B7'],
  ['olive', 'Olive', '#606C38', '#B9BA68'],
  ['sage', 'Sage Green', '#5F8575', '#8AB5A3'],
  ['teal', 'Deep Teal', '#0D766E', '#2DD4BF'],
  ['mint', 'Mint', '#00CBA0', '#94E9D0'],
  ['turquoise', 'Turquoise', '#01A99A', '#1AB2A4'],
  ['aqua', 'Aqua / Cyan', '#00E5F0', '#73F1F7'],
  ['sky-blue', 'Sky Blue', '#68C6F5', '#9ADCFB'],
  ['dodger-blue', 'Dodger Blue', '#008FF8', '#63BBFB'],
  ['ocean', 'Ocean Blue', '#2580B7', '#69A7CD'],
  ['blue', 'Pure Blue', '#0000FF', '#7474FF'],
  ['azure', 'Azure Blue', '#127FFF', '#52A2FF'],
  ['royal-blue', 'Royal Blue', '#3A52BC', '#919ED9'],
  ['deep-sea', 'Deep Sea Blue', '#00447D', '#B0C5D7'],
  ['oxford', 'Navy Blue', '#10294F', '#5278AE'],
  ['indigo', 'Indigo', '#3730A3', '#A5B4FC'],
  ['slate-blue', 'Slate Blue', '#6A789B', '#A3B1D2'],
  ['deep-slate', 'Deep Slate', '#254655', '#92A3AA'],
  ['violet', 'Violet', '#703CFF', '#987AFF'],
  ['plum', 'Purple', '#581C87', '#C084FC'],
  ['lilac', 'Lilac', '#B690D1', '#CBA5E8'],
  ['beige', 'Beige', '#C5AE85', '#DCC9A8'],
  ['cream', 'Cream', '#FFF1CF', '#FFF5DF'],
  ['silver', 'Silver', '#AEB5BC', '#CFD5DB'],
  ['black', 'Black', '#000000', '#707070'],
] as const;

export type AccentThemeId = typeof ACCENT_THEMES[number][0];
export const DEFAULT_ACCENT: AccentThemeId = 'crimson';
// Keep old account selections in their retained color family, never discard them.
export const LEGACY_ACCENTS: Readonly<Record<string, AccentThemeId>> = {
  "cinnamon": "mocha",
  "terracotta": "persimmon",
  "sandstone": "beige",
  "espresso": "mocha",
  "walnut": "mocha",
  "hazelnut": "mocha",
  "sienna": "mocha",
  "cashmere": "beige",
  "nordic": "oxford",
  "cobalt": "blue",
  "pacific": "sky-blue",
  "matcha": "sage",
  "eucalyptus": "teal",
  "amber": "gold",
  "honey": "persimmon",
  "lavender": "slate-blue",
  "mulberry": "plum",
  "rosewood": "rose",
  "khaki": "olive",
  "storm": "deep-slate",
  "charcoal": "deep-slate",
  "monochrome": "deep-slate",
  "scarlet": "crimson",
  "golden-wheat": "gold",
  "pebble": "silver",
  "brick": "crimson",
  "cocoa": "mocha",
  "pistachio": "spring-lime",
  "coral-pink": "salmon",
  "denim-slate": "slate-blue",
  "poppy": "crimson",
  "lime-leaf": "spring-lime",
  "mushroom": "mocha",
  "lichen": "olive",
  "lemon": "yellow",
  "stone": "silver",
  "antique-gold": "gold",
  "cornflower": "sky-blue",
  "bronze-olive": "olive",
  "blue-smoke": "slate-blue",
  "vermilion": "crimson",
  "pear": "spring-lime",
  "lake-blue": "blue"
};
export const normalizeAccent = (id: unknown): AccentThemeId => {
  if (typeof id !== 'string') return DEFAULT_ACCENT;
  return ACCENT_THEMES.find(theme => theme[0] === id)?.[0] ?? LEGACY_ACCENTS[id] ?? DEFAULT_ACCENT;
};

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