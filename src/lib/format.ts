const inrFormat = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const numberFormat = new Intl.NumberFormat("en-IN");
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

export const formatInr = (amount: number | null) => (amount === null ? "Not recorded" : inrFormat.format(amount));
export const formatNumber = (value: number) => numberFormat.format(value);
/** DD/MM/YYYY in Indian time. */
export const formatDate = (iso: string | null) => (iso === null ? "None" : dateFormat.format(new Date(iso)));

const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
export const formatDateTime = (iso: string) => `${formatDate(iso)}, ${timeFormat.format(new Date(iso))}`;

export function formatSalaryRange(min: number | null, max: number | null) {
  if (min === null && max === null) return "Not stated";
  if (min === null || max === null) return formatInr(min ?? max);
  return `${formatInr(min)} to ${formatInr(max)}`;
}

export const maskPhone = (phone: string | null) => phone && `${phone.slice(0, 3)}******${phone.slice(-4)}`;
export const maskEmail = (email: string) => email.replace(/^(.).*@/, "$1***@");
