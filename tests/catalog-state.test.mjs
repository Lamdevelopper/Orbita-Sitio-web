import assert from "node:assert/strict";
import test from "node:test";
import { applyPlacements, mergeSaved, predictUpdate } from "../components/admin/catalog-state.ts";

const row = (id, homepageSlot, homepageRank, status = "published") => ({ id, homepageSlot, homepageRank, status });
const rows = [row(1, "hero", 1), row(2, "featured", 1), row(3, "featured", 2), row(4, "feed", 1), row(5, "feed", 2)];
const slots = (list) => Object.fromEntries(list.map((item) => [item.id, `${item.homepageSlot}${item.homepageRank}`]));

test("elegir otra portada anticipa el desplazamiento de la anterior", () => {
  const next = predictUpdate(rows, 3, { homepageSlot: "hero" });
  assert.equal(slots(next)[3], "hero1");
  assert.equal(next.filter((item) => item.homepageSlot === "hero").length, 1);
  assert.match(slots(next)[1], /^feed/);
});

test("mover en destacados intercambia y no toca otras filas", () => {
  const next = predictUpdate(rows, 2, { homepageRank: 2 });
  assert.equal(slots(next)[2], "featured2");
  assert.equal(slots(next)[3], "featured1");
  assert.equal(next[3], rows[3], "las filas sin cambios conservan su identidad");
});

test("archivar oculta y compacta; publicar solo cambia el estado", () => {
  const archived = predictUpdate(rows, 4, { status: "archived" });
  assert.equal(slots(archived)[4], "hidden0");
  assert.equal(slots(archived)[5], "feed1");
  const published = predictUpdate([row(1, "feed", 1, "draft")], 1, { status: "published" });
  assert.deepEqual(published, [row(1, "feed", 1)]);
});

test("integra lo guardado sin recargar el catálogo", () => {
  const added = mergeSaved(rows, { ...row(6, "feed", 1), title: "Nuevo" }, [{ id: 4, homepageSlot: "feed", homepageRank: 2 }]);
  assert.equal(added[0].id, 6);
  assert.equal(slots(added)[4], "feed2");
  assert.equal(mergeSaved(rows, row(2, "featured", 1, "review"), []).length, rows.length);
  assert.deepEqual(applyPlacements(rows, []), rows);
});
