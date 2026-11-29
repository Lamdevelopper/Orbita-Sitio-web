import assert from "node:assert/strict";
import test from "node:test";
import { recentArticles } from "../lib/recent-articles.ts";

test("sorts by publication time, independent of the input order and article edits", () => {
  const older = { published: "noviembre 2026", publishedAt: "2026-11-29T10:00:00Z", updatedAt: "2026-11-30" };
  const newer = { published: "noviembre 2026", publishedAt: "2026-11-29T12:00:00Z" };
  const history = { published: "12 julio 2026" };
  const month = { published: "julio 2026" };
  const undated = { published: "sin fecha" };
  const items = [older, month, history, undated, newer];

  assert.deepEqual(recentArticles(items, 4), [newer, older, history, month]);
  assert.equal(items[0], older);
  assert.equal(recentArticles(Array(10).fill(older)).length, 8);
});
