/** Strip leading zeros while preserving decimals: "090" → "90", "0.5" stays "0.5" */
export function stripLeadingZeros(raw: string): string {
  if (!raw) return raw;
  if (raw.includes('.')) {
    const [intPart, ...rest] = raw.split('.');
    const dec = rest.join('.');
    const cleanInt = intPart.replace(/^0+(?=\d)/, '') || '0';
    return `${cleanInt}.${dec}`;
  }
  if (raw === '0') return '0';
  return raw.replace(/^0+(?=\d)/, '');
}

export function parseNumericInput(raw: string, integer = false): number {
  const cleaned = stripLeadingZeros(raw.trim());
  if (cleaned === '' || cleaned === '.') return 0;
  const n = integer ? parseInt(cleaned, 10) : parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export function formatNumericDisplay(value: number, integer = false): string {
  if (!Number.isFinite(value)) return '';
  return integer ? String(Math.trunc(value)) : String(value);
}
