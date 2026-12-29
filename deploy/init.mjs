import {randomBytes} from "node:crypto";
import {writeFileSync} from "node:fs";

const secret = () => randomBytes(32).toString("hex");
writeFileSync(process.argv[2] || ".env.pilot", `DB_ADMIN_PASSWORD=${secret()}
DB_PASSWORD=${secret()}
COOKIE_SECRET=${secret()}
INVENTORY_TOKEN=${secret()}
SHIPPING_TOMAN='{"*":65000,"شیراز":25000}'
TRANSFER_INSTRUCTIONS='فقط برای تست، پول واریز نکنید'
`, {flag:"wx",mode:0o600});
