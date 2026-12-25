// Paint = [r, g, b, metalness, roughness, glow], colours in linear light.
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const hex = (value) => [16, 8, 0].map((shift) => linear(((value >> shift) & 255) / 255));
const paint = (value, metal, rough, glow = 0) => Object.freeze([...hex(value), metal, rough, glow]);

export const GOLD = paint(0xffc65a, 1, 0.26);
export const OLD_GOLD = paint(0xd99a35, 1, 0.42);
export const ROSE_GOLD = paint(0xf0a25a, 1, 0.3);
export const VERMILION = paint(0xb5170f, 0, 0.42);
export const LACQUER = paint(0x7d0d0a, 0, 0.3);
export const DARK_LACQUER = paint(0x3a0806, 0, 0.34);
export const SKIN = paint(0xf0b48c, 0, 0.42);
export const LIP = paint(0xb23a2e, 0, 0.36);
export const HAIR = paint(0x17120f, 0, 0.38);
export const BLACK = paint(0x120c0e, 0.15, 0.3);
export const JADE = paint(0x2f9a6a, 0, 0.16);
export const MALACHITE = paint(0x15705c, 0, 0.38);
export const AZURE = paint(0x1c4a86, 0, 0.36);
export const RUBY = paint(0xd0102a, 0.1, 0.12, 0.25);
export const IVORY = paint(0xf6ead0, 0, 0.35);
export const STONE = paint(0x8f9390, 0, 0.82);
export const DARK_STONE = paint(0x5a605f, 0, 0.78);
export const BRONZE = paint(0x7a5a30, 0.9, 0.42);
export const CLOUD = paint(0xfff1dc, 0, 0.75);
export const ORANGE = paint(0xf08a1c, 0, 0.5);
export const LEAF = paint(0x2d6a2a, 0, 0.6);
