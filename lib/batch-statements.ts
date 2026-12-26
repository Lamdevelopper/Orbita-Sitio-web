import { getTableColumns, sql, type SQL } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { articles, newsletterDeliveries } from "../db/schema.ts";
import type { HomepageSlot } from "./editorial-contract.ts";

/**
 * Escrituras masivas que viajan dentro de `db.batch()`. Ambas usan un número
 * fijo de parámetros (D1 admite 100 por consulta) y los constructores de
 * Drizzle: su batch de D1 no puede enlazar los parámetros de un `db.run()` crudo.
 */
type Db = Pick<DrizzleD1Database<Record<string, unknown>>, "insert" | "update">;

/** Reescribe slot y rank de todas las filas indicadas en un solo UPDATE. */
export function placementStatement(db: Db, placements: ReadonlyArray<{ id: number; homepageSlot: HomepageSlot; homepageRank: number }>) {
  const changes = JSON.stringify(Object.fromEntries(placements.map((row) => [row.id, [row.homepageSlot, row.homepageRank]])));
  return db.update(articles).set({
    homepageSlot: sql`json_extract(${changes}, '$."' || id || '"[0]')`,
    homepageRank: sql`json_extract(${changes}, '$."' || id || '"[1]')`,
  }).where(sql`id IN (SELECT CAST(key AS INTEGER) FROM json_each(${changes}))`);
}

type DeliveryColumn = keyof typeof newsletterDeliveries.$inferSelect;

/** Encola una entrega por suscriptor activo, solo si la campaña sigue en borrador. */
export function queueDeliveriesStatement(db: Db, campaignId: number, now: Date) {
  const queuedAt = now.getTime();
  const values: Partial<Record<DeliveryColumn, SQL>> = {
    campaignId: sql`${campaignId}`, subscriberId: sql`id`, status: sql`'queued'`, attempts: sql`0`,
    nextAttemptAt: sql`${queuedAt}`, createdAt: sql`${queuedAt}`, updatedAt: sql`${queuedAt}`,
  };
  // insert().select() espera todas las columnas en el orden de la tabla.
  const columns = Object.keys(getTableColumns(newsletterDeliveries)) as DeliveryColumn[];
  return db.insert(newsletterDeliveries).select(sql`SELECT ${sql.join(columns.map((column) => values[column] ?? sql`NULL`), sql`, `)}
    FROM subscribers WHERE status = 'active'
    AND EXISTS (SELECT 1 FROM newsletter_campaigns WHERE id = ${campaignId} AND status = 'draft')`)
    .onConflictDoNothing();
}
