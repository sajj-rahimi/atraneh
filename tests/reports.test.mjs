import test from "node:test";
import assert from "node:assert/strict";
import { stockItems } from "../src/stock.js";
import { materials, planBatch } from "../src/materials.js";
import { inventoryReport, reportSheets, purchaseList } from "../src/reports.js";

function fixture() {
  return {
    stock: stockItems.map(({ sku }) => ({ sku, available: 1, threshold: 0, price_irr: 100000 })),
    materials: materials.map(({ sku }) => ({
      sku, available: sku.startsWith("liquid-") ? 4800 : 230, threshold: 10, unit_cost: 100,
    })),
  };
}

test("report converts server prices to toman and excludes workshop capacity from retail value", () => {
  const report = inventoryReport(fixture(), 600);
  assert.equal(report.value, report.variants.length * 10000);
  const bottle = report.variants.find(item => item.sku === "citrus-30");
  assert.equal(bottle.cost, 3400);
  assert.equal(bottle.profit, 6000);
  assert.equal(bottle.margin, 0.6);
  assert.equal(report.variants.find(item => item.sku === "citrus-2").cost, 400);
  assert.equal(reportSheets(report, []).length, 5);
});

test("purchase budget targets one above threshold and preserves unknown costs", () => {
  const data = fixture();
  const box = data.materials.find(item => item.sku === "box");
  box.available = box.threshold;
  assert.equal(inventoryReport(data).budget, 100);
  box.unit_cost = null;
  const report = inventoryReport(data);
  assert.equal(report.budget, null);
  assert.equal(report.variants.find(item => item.sku === "citrus-30").margin, null);
  assert.equal(purchaseList(report.reorder).rows[0].at(-1), null);
  box.available++;
  assert.equal(inventoryReport(data).budget, 0);
});

test("bulk purchase export deducts ready bottles and materials already on hand", () => {
  const plan = planBatch("citrus-30", 2000, 4, fixture().materials);
  assert.deepEqual(purchaseList(plan.lines).rows.map(row => row[3]), [55080, 1766, 1766, 1766, 1766]);
});
