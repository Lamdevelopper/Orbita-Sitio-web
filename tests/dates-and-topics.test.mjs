import assert from "node:assert/strict";
import test from "node:test";
import { editorialMonthStart, editorialOffsetMinutes, formatMonthYear, monthNumber, formatDay } from "../lib/dates.ts";
import { newestFirst } from "../lib/recent-articles.ts";
import { countTopics } from "../lib/topics.ts";

test("un artículo nocturno conserva su mes en la hora de la redacción", () => {
  // 30 de noviembre, 20:00 en Ciudad de México = 1 de diciembre en UTC.
  assert.equal(formatMonthYear(new Date("2026-12-01T02:00:00.000Z")), "noviembre de 2026");
  // Una fecha impresa sin hora se guarda a medianoche UTC y no debe retroceder un mes.
  assert.equal(formatMonthYear(new Date("2026-03-01T00:00:00.000Z")), "marzo de 2026");
});

test("el mes de la analítica empieza a medianoche local", () => {
  assert.equal(editorialOffsetMinutes(new Date("2026-12-25T00:00:00Z")), -360);
  assert.equal(new Date(editorialMonthStart(new Date("2026-12-01T03:00:00Z"))).toISOString(), "2026-11-01T06:00:00.000Z");
});

test("reconoce meses en español", () => {
  assert.equal(monthNumber("Marzo"), 3);
  assert.equal(monthNumber("setiembre"), 9);
  assert.equal(monthNumber("primavera"), 0);
});

test("lo más nuevo primero, con fechas exactas o de mes", () => {
  const list = newestFirst([
    { slug: "impreso", published: "Marzo 2026" },
    { slug: "reciente", published: "diciembre de 2026", publishedAt: "2026-12-10T10:00:00.000Z" },
    { slug: "anterior", published: "diciembre de 2026", publishedAt: "2026-12-02T10:00:00.000Z" },
  ]);
  assert.deepEqual(list.map(({ slug }) => slug), ["reciente", "anterior", "impreso"]);
});

test("agrupa categorías que solo cambian en acentos o mayúsculas", () => {
  const topics = countTopics([{ category: "Ingeniería" }, { category: "ingenieria " }, { category: "Física" }, { category: " " }]);
  assert.deepEqual(topics.map(({ label, count }) => [label, count]), [["Ingeniería", 2], ["Física", 1]]);
});

test("un día sin hora se escribe en corto y no se recorre por la zona horaria", () => {
  assert.equal(formatDay("2026-12-07"), "7 dic");
  assert.equal(formatDay("2026-01-01"), "1 ene");
});
