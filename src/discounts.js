export const validCode = /^[A-Z0-9][A-Z0-9_-]{2,23}$/;

export function validCampaign({ code, kind, amount, minimum, days, quota }) {
  const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  return typeof code === "string" && validCode.test(code) &&
    ["percent","fixed"].includes(kind) &&
    integer(amount, 1, kind === "percent" ? 100 : 100000000) &&
    integer(minimum, 0, 1000000000) && integer(days, 1, 365) && integer(quota, 1, 1000000);
}

export function discountFor(campaign, subtotal, now = Date.now()) {
  if (!campaign || !campaign.active || campaign.used >= campaign.quota ||
      now >= Number(campaign.expires) || subtotal < campaign.minimum) return 0;
  return campaign.kind === "percent"
    ? Math.floor(subtotal * campaign.amount / 100)
    : Math.min(campaign.amount, subtotal);
}
