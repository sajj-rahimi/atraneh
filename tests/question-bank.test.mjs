import assert from "node:assert/strict";
import test from "node:test";
import { questionBank } from "../src/question-bank.js";
import { answers, matchKnownQuestion, normalizeQuestion, routeQuestion, topics } from "../src/support-tree.js";

test("the bank has unique labels and unambiguous questions with valid responses", () => {
  const labels = new Set();
  const phrases = new Map();
  for (const category of questionBank) {
    for (const label of category.children) {
      assert.ok(!labels.has(label.id), label.id);
      labels.add(label.id);
      const { topic, faq } = label.response;
      assert.ok(topics.some(item => item.id === topic), topic);
      if (faq) assert.ok(answers.some(answer => answer.id === faq), faq);
      for (const question of label.questions) {
        const normalized = normalizeQuestion(question);
        assert.ok(!phrases.has(normalized) || phrases.get(normalized) === label.id, question);
        phrases.set(normalized, label.id);
        assert.equal(matchKnownQuestion(question).categoryId, category.id);
        assert.equal(matchKnownQuestion(question).labelId, label.id);
        assert.deepEqual(routeQuestion(question), faq ? { topic, faq } : { topic });
      }
    }
  }
});

test("exact bank matches tolerate Persian digits, punctuation, and spacing", () => {
  assert.equal(matchKnownQuestion("  نارنجستان 30 میل موجوده ! ")?.labelId, "variant-availability");
  assert.equal(matchKnownQuestion("قیمت 2,000 عدد چای باران چقدره")?.labelId, "bulk-price");
});

test("unknown phrases remain distinguishable from authored questions", () => {
  assert.equal(matchKnownQuestion("این رو میخوام"), null);
  assert.deepEqual(routeQuestion("این رو میخوام"), { topic: "clarify" });
});
