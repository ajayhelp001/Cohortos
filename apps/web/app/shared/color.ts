export function lightness(hex: string) {
  return [1, 3, 5].reduce((sum, offset, i) => {
    const v = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return sum + [0.2126, 0.7152, 0.0722][i] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  }, 0);
}
