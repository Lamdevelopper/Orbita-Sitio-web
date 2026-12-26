import assert from "node:assert/strict";
import test from "node:test";
import { describeApiError, RequestError } from "../lib/api-errors.ts";

/** Así llegan los fallos de D1: Drizzle guarda el motivo en `cause`. */
const wrapped = (reason) => new Error("Failed query: insert into …", { cause: new Error(`D1_ERROR: ${reason}: SQLITE_CONSTRAINT`) });

test("un JSON roto es culpa de la solicitud, no del servidor", () => {
  let error;
  try { JSON.parse("{"); } catch (problem) { error = problem; }
  assert.deepEqual(describeApiError(error), { status: 400, error: "La solicitud no contiene JSON válido.", log: false });
});

test("los duplicados explican qué campo choca aunque Drizzle envuelva el error", () => {
  assert.equal(describeApiError(wrapped("UNIQUE constraint failed: articles.slug")).status, 409);
  assert.match(describeApiError(wrapped("UNIQUE constraint failed: editions.number")).error, /número/);
  assert.match(describeApiError(wrapped("UNIQUE constraint failed: authors.slug")).error, /autor/);
  assert.equal(describeApiError(wrapped("FOREIGN KEY constraint failed")).status, 409);
});

test("una base sin inicializar o lenta es 503 y queda en el log", () => {
  for (const reason of ["no such table: articles", "Network connection lost."]) {
    const failure = describeApiError(wrapped(reason));
    assert.equal(failure.status, 503);
    assert.equal(failure.log, true);
  }
});

test("los errores propios conservan su mensaje y lo desconocido no filtra detalles", () => {
  assert.deepEqual(describeApiError(new RequestError("Slug inválido")), { status: 400, error: "Slug inválido", log: false });
  const unknown = describeApiError(new Error("secreto interno"));
  assert.equal(unknown.status, 500);
  assert.doesNotMatch(unknown.error, /secreto/);
});
