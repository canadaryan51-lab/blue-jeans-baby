export function formatPeso(centavos: number): string {
  const whole = centavos % 100 === 0;
  const amount = centavos / 100;
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function availableSizes(sizeStock: Record<string, number>): string[] {
  return Object.entries(sizeStock)
    .filter(([, stock]) => stock > 0)
    .map(([size]) => size);
}

export function sizesSummary(sizeStock: Record<string, number>): string {
  const sizes = availableSizes(sizeStock);
  if (sizes.length === 0) return 'Sold out';
  return `Sizes: ${sizes.join(' · ')}`;
}

export function categoryLabel(category: 'BRAND_NEW' | 'SECOND_HAND'): string {
  return category === 'BRAND_NEW' ? 'Brand new' : 'Pre-loved';
}
