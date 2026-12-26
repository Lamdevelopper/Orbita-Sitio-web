import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { drizzle } from "drizzle-orm/d1";
import { placementStatement, queueDeliveriesStatement } from "../lib/batch-statements.ts";

const MIGRATIONS = new URL("../drizzle/", import.meta.url);

/** D1 mínimo sobre SQLite real con las migraciones del repo: prueba el SQL y el enlace de parámetros. */
function createDatabase() {
  const sqlite = new DatabaseSync(":memory:");
  for (const file of readdirSync(MIGRATIONS).filter((name) => name.endsWith(".sql")).sort()) {
    sqlite.exec(readFileSync(new URL(file, MIGRATIONS), "utf8").replaceAll("--> statement-breakpoint", ""));
  }
  const statement = (query, params = []) => ({
    params,
    bind: (...values) => {
      assert.ok(values.length <= 100, "D1 admite 100 parámetros por consulta");
      return statement(query, values);
    },
    run: async () => ({ success: true, results: sqlite.prepare(query).all(...params), meta: {} }),
    all: async () => ({ success: true, results: sqlite.prepare(query).all(...params), meta: {} }),
  });
  const binding = { prepare: (query) => statement(query), batch: (items) => Promise.all(items.map((item) => item.run())) };
  return { sqlite, db: drizzle(binding) };
}

/** Rellena las columnas obligatorias que la prueba no menciona. */
function insert(sqlite, table, row) {
  const missing = sqlite.prepare(`PRAGMA table_info(${table})`).all()
    .filter((column) => column.notnull && column.dflt_value === null && !column.pk && !(column.name in row));
  const full = { ...row, ...Object.fromEntries(missing.map((column) => [column.name, /int/i.test(column.type) ? 1 : `x-${row.id}`])) };
  const keys = Object.keys(full);
  sqlite.prepare(`INSERT INTO ${table} (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`).run(...Object.values(full));
}

test("reordena cientos de artículos en una sola consulta dentro del batch", async () => {
  const { sqlite, db } = createDatabase();
  insert(sqlite, "authors", { id: 1 });
  for (let id = 1; id <= 300; id += 1) {
    insert(sqlite, "articles", { id, author_id: 1, homepage_slot: "feed", homepage_rank: id, updated_at: 7 });
  }
  const placements = Array.from({ length: 299 }, (_, index) => ({ id: index + 1, homepageSlot: index ? "feed" : "hero", homepageRank: index || 1 }));
  await db.batch([placementStatement(db, placements)]);

  const row = (id) => ({ ...sqlite.prepare("SELECT homepage_slot AS slot, homepage_rank AS rank, updated_at AS updated FROM articles WHERE id = ?").get(id) });
  assert.deepEqual(row(1), { slot: "hero", rank: 1, updated: 7 });
  assert.deepEqual(row(299), { slot: "feed", rank: 298, updated: 7 });
  assert.deepEqual(row(300), { slot: "feed", rank: 300, updated: 7 }, "lo no incluido queda igual");
});

test("encola una entrega por suscriptor activo y nunca dos veces", async () => {
  const { sqlite, db } = createDatabase();
  for (let id = 1; id <= 150; id += 1) insert(sqlite, "subscribers", { id, status: id <= 120 ? "active" : "pending" });
  insert(sqlite, "newsletter_campaigns", { id: 1, status: "draft" });

  const now = new Date(1_700_000_000_000);
  await db.batch([queueDeliveriesStatement(db, 1, now)]);
  await db.batch([queueDeliveriesStatement(db, 1, now)]);
  const [summary] = sqlite.prepare("SELECT count(*) AS total, min(status) AS status, min(next_attempt_at) AS due, max(lease_owner) AS lease FROM newsletter_deliveries").all();
  assert.deepEqual({ ...summary }, { total: 120, status: "queued", due: now.getTime(), lease: null });

  sqlite.exec("DELETE FROM newsletter_deliveries; UPDATE newsletter_campaigns SET status = 'queued'");
  await db.batch([queueDeliveriesStatement(db, 1, now)]);
  assert.equal(sqlite.prepare("SELECT count(*) AS total FROM newsletter_deliveries").get().total, 0, "una campaña ya encolada no se vuelve a llenar");
});
