/**
 * Formats any ISO string, timestamp number, or Date object into exact
 * "DD/MM/YYYY HH:MM" (24-hour, zero-padded, no comma) format.
 */
export function formatChatDateTime(
  value?: string | number | Date | null
): string {
  if (value === undefined || value === null || value === '') return '';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = String(d.getFullYear());
  const hour = String(d.getHours()).padStart(2, '0');
  const minute = String(d.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} ${hour}:${minute}`;
}
