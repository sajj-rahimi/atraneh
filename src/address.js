export const fields = [
  {
    name: "recipient",
    label: "نام و نام خانوادگی",
    example: "مینا نمونه",
    valid: (v) => /^\p{L}[\p{L}‌ ً-ٟ.-]+$/u.test(v) && v.length >= 3,
    error: "نام گیرنده را با حروف بنویسید.",
  },
  {
    name: "phone",
    label: "تلفن همراه",
    example: "۰۹۱۲۰۰۰۰۰۰۰",
    numeric: true,
    valid: (v) => /^09\d{9}$/.test(v),
    error: "شماره همراه باید ۱۱ رقم باشد و با ۰۹ شروع شود.",
  },
  {
    name: "city",
    label: "شهر",
    example: "شیراز",
    valid: (v) => /\p{L}.*\p{L}/u.test(v),
    error: "نام شهر را وارد کنید.",
  },
  {
    name: "postcode",
    label: "کد پستی",
    example: "۷۱۳۴۵۶۷۸۹۰",
    numeric: true,
    valid: (v) => /^\d{10}$/.test(v),
    error: "کد پستی ۱۰ رقمی را وارد کنید.",
  },
  {
    name: "address",
    label: "نشانی کامل",
    example: "خیابان نمونه، کوچه نارنج، پلاک ۱۲",
    valid: (v) => v.length >= 8 && /\p{L}/u.test(v),
    error: "نشانی را با نام خیابان و پلاک وارد کنید.",
  },
];
export function latinDigits(value) {
  return value.replace(/[۰-۹٠-٩]/g, (digit) =>
    String(digit.charCodeAt(0) % 16),
  );
}
export function normalizeAddress(data) {
  const result = {};
  for (const field of fields) {
    const raw = data?.[field.name];
    if (typeof raw !== "string" || raw.includes("\0") || raw.length > (field.name==="address" ? 220 : 70)) return null;
    const value = field.numeric ? latinDigits(raw.trim()).replace(/[ –-]/g,"") : raw.trim();
    if (!field.valid(value)) return null;
    result[field.name] = value;
  }
  return result;
}
