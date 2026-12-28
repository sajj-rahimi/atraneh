const messages = {
  invalid_coupon: "کد معتبر نیست یا شرایط تخفیف برقرار نیست. کد، حداقل خرید و اعتبار را بررسی کن.",
  out_of_stock: "موجودی کافی نیست. تعداد کالاها را در سبد تغییر بده.",
  expired: "زمان تأیید تمام شد. به مرحله تحویل برگرد و مبلغ را دوباره بررسی کن.",
  price_changed: "قیمت تغییر کرد. از مرحله تحویل دوباره ادامه بده.",
  unknown_quote: "درخواست پیدا نشد. کوکی مرورگر را فعال کن و از مرحله تحویل دوباره ادامه بده.",
};

export async function ordersApi(path, data) {
  let response;
  try {
    response = await fetch("/api/" + path, data ? {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Atraneh": "store" },
      body: JSON.stringify(data),
    } : {});
  } catch {
    throw new Error("ارتباط با فروشگاه قطع شد. دوباره تلاش کن.");
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw new Error(messages[result?.message] || "بررسی سفارش انجام نشد. دوباره تلاش کن.");
  }
  return result;
}
