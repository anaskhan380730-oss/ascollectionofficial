export type PaletteColor = { name: string; hex: string };

export const PRODUCT_COLOR_PALETTE: PaletteColor[] = [
  { name: 'Black', hex: '#24221f' },
  { name: 'White', hex: '#ffffff' },
  { name: 'Ivory', hex: '#f4efdf' },
  { name: 'Cream', hex: '#eee4cf' },
  { name: 'Beige', hex: '#d5c1a1' },
  { name: 'Skin', hex: '#d2aa8e' },
  { name: 'Camel', hex: '#b98b58' },
  { name: 'Brown', hex: '#76533b' },
  { name: 'Chocolate', hex: '#51352b' },
  { name: 'Grey', hex: '#a8a7a2' },
  { name: 'Charcoal', hex: '#4b4a47' },
  { name: 'Navy', hex: '#26364f' },
  { name: 'Blue', hex: '#557ba6' },
  { name: 'Sky Blue', hex: '#9ac6df' },
  { name: 'Teal', hex: '#397c78' },
  { name: 'Green', hex: '#66805d' },
  { name: 'Olive', hex: '#777345' },
  { name: 'Mint', hex: '#b9d5c1' },
  { name: 'Maroon', hex: '#733746' },
  { name: 'Red', hex: '#b94545' },
  { name: 'Rust', hex: '#a45135' },
  { name: 'Pink', hex: '#dda9b6' },
  { name: 'Rose Pink', hex: '#c88091' },
  { name: 'Purple', hex: '#76598f' },
  { name: 'Lavender', hex: '#b5a4ce' },
  { name: 'Mustard', hex: '#c3a03f' },
  { name: 'Gold', hex: '#bd9b57' },
  { name: 'Orange', hex: '#d27b3e' },
];

export function colorName(value: string) {
  return value.split('|')[0].trim();
}

export function colorHex(value: string) {
  const [label, savedHex] = value.split('|');
  if (savedHex && /^#[\da-f]{3,8}$/i.test(savedHex)) return savedHex;
  if (/^#[\da-f]{3,8}$/i.test(label.trim())) return label.trim();
  const normalized = label.trim().toLowerCase();
  return PRODUCT_COLOR_PALETTE.find(color => color.name.toLowerCase() === normalized)?.hex || '#c8bda9';
}
