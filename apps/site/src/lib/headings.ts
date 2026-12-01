/** Real heading text read by assistive technology; never a decorative eyebrow. */
export function headingContext(value?: string | null): string {
  return value?.trim() ? `${value.trim()}: ` : '';
}
