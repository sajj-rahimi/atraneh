export function shippingFee(rates, city="") {
  const key = city.trim().replace(/ي/g,"ی").replace(/ك/g,"ک").replace(/\s+/g," ");
  return Object.hasOwn(rates,key) ? rates[key] : rates["*"];
}
