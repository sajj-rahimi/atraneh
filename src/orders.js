const messages = {
  too_many_holds:"سه سفارش در انتظار پرداخت یا بررسی داری. سفارش‌های من را ببین.",
  invalid_recipient:"اطلاعات گیرنده معتبر نیست.",
  invalid_reference:"کد پیگیری را بررسی کن.",
  stale_payment:"وضعیت پرداخت تغییر کرده است. سفارش را دوباره باز کن.",
  credentials:"نام کاربری یا رمز عبور درست نیست.",
  username_taken:"این نام کاربری قبلاً انتخاب شده است.",
  account_changed:"حساب تغییر کرده یا زمان ورود تمام شده است. صفحه را تازه‌سازی کن.",
  invalid_save:"اطلاعات واردشده معتبر نیست.",
  address_limit:"حداکثر ۱۰ نشانی می‌توانی ذخیره کنی.",
  rate_limited:"درخواست‌های زیادی ثبت شده است. یک دقیقه دیگر تلاش کن.",
  invalid_coupon: "کد معتبر نیست یا شرایط تخفیف برقرار نیست. کد، حداقل خرید و اعتبار را بررسی کن.",
  out_of_stock: "موجودی کافی نیست. تعداد کالاها را در سبد تغییر بده.",
  expired: "زمان تأیید تمام شد. به مرحله تحویل برگرد و مبلغ را دوباره بررسی کن.",
  unknown_sample:"این نمونه در سفارش‌های شما تأیید نشده است. نمونه نهایی را از سفارش‌ها انتخاب کن.",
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
