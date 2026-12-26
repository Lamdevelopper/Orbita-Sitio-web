import { EDITORIAL_LOCALE, EDITORIAL_TIMEZONE } from "./editorial-contract.ts";

const monthNames = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat(EDITORIAL_LOCALE, { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2000, index, 1))),
);

/** "Marzo" → 3; acepta la variante "setiembre". 0 si no es un mes. */
export function monthNumber(name: string) {
  return monthNames.indexOf(name.trim().toLowerCase().replace(/^setiembre$/, "septiembre")) + 1;
}

/**
 * Las fechas sin hora (archivo impreso, ediciones) se guardan a medianoche UTC
 * y deben leerse en UTC; un instante real se lee en la hora de la redacción.
 * Sin esta distinción, algo publicado el 30 de noviembre por la noche aparecía
 * como «diciembre», y lo impreso el 1 de marzo como «febrero».
 */
export function editorialTimeZone(date: Date) {
  return date.getTime() % 86_400_000 === 0 ? "UTC" : EDITORIAL_TIMEZONE;
}

export function formatMonthYear(date: Date) {
  return new Intl.DateTimeFormat(EDITORIAL_LOCALE, { month: "long", year: "numeric", timeZone: editorialTimeZone(date) }).format(date);
}

/** Día sin hora (`YYYY-MM-DD`) en corto: «7 dic». */
export function formatDay(day: string) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(EDITORIAL_LOCALE, { day: "numeric", month: "short", timeZone: "UTC" }).replace(/[-.]/g, " ").replace(/\s+/g, " ").trim();
}

export function formatYear(date: Date) {
  return new Intl.DateTimeFormat(EDITORIAL_LOCALE, { year: "numeric", timeZone: editorialTimeZone(date) }).format(date);
}

/** Desfase de la zona editorial en minutos (America/Mexico_City → -360), para agrupar por día local en SQL. */
export function editorialOffsetMinutes(date = new Date()) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: EDITORIAL_TIMEZONE, timeZoneName: "longOffset" })
    .formatToParts(date).find((part) => part.type === "timeZoneName")?.value ?? "GMT";
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  return match ? (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3])) : 0;
}

/** Primer instante del mes en curso según el calendario de la redacción. */
export function editorialMonthStart(now = new Date()) {
  const offset = editorialOffsetMinutes(now) * 60_000;
  const local = new Date(now.getTime() + offset);
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - offset;
}
