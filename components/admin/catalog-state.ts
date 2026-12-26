import { calculatePlacements } from "../../lib/editorial-model.ts";
import type { ArticleStatus, HomepageSlot } from "../../lib/editorial-contract.ts";

type Row = { id: number; status: ArticleStatus; homepageSlot: HomepageSlot; homepageRank: number };
type Placement = Pick<Row, "id" | "homepageSlot" | "homepageRank">;

/** Aplica ubicaciones y conserva la identidad de las filas que no cambiaron, para no volver a pintarlas. */
export function applyPlacements<T extends Row>(rows: readonly T[], placements: readonly Placement[]): T[] {
  const byId = new Map(placements.map((placement) => [placement.id, placement]));
  return rows.map((row) => {
    const next = byId.get(row.id);
    return !next || (next.homepageSlot === row.homepageSlot && next.homepageRank === row.homepageRank)
      ? row
      : { ...row, homepageSlot: next.homepageSlot, homepageRank: next.homepageRank };
  });
}

/**
 * Anticipa en pantalla lo que hará el servidor con una acción rápida. Usa el
 * mismo modelo de ubicación (calculatePlacements), así que la respuesta real
 * normalmente coincide y la lista no salta.
 */
export function predictUpdate<T extends Row>(
  rows: readonly T[],
  id: number,
  updates: Partial<Pick<Row, "status" | "homepageSlot" | "homepageRank">>,
): T[] {
  const current = rows.find((row) => row.id === id);
  if (!current) return [...rows];
  const archiving = updates.status === "archived";
  const slot = archiving ? "hidden" : updates.homepageSlot ?? current.homepageSlot;
  const ranked = slot === "featured" || slot === "feed";
  const moves = archiving || slot !== current.homepageSlot
    || (ranked && updates.homepageRank !== undefined && updates.homepageRank !== current.homepageRank);
  const next = updates.status === undefined ? [...rows]
    : rows.map((row) => row.id === id ? { ...row, status: updates.status! } : row);
  return moves ? applyPlacements(next, calculatePlacements(next, id, slot, updates.homepageRank)) : next;
}

/** Integra la respuesta del servidor: el artículo guardado (o nuevo, arriba) y las filas que reacomodó. */
export function mergeSaved<T extends Row>(rows: readonly T[], saved: T, placements: readonly Placement[]): T[] {
  const known = rows.some((row) => row.id === saved.id);
  const next = known ? rows.map((row) => row.id === saved.id ? { ...row, ...saved } : row) : [saved, ...rows];
  return applyPlacements(next, placements);
}
