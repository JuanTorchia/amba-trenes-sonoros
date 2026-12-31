// Fechas civiles GTFS (AAAAMMDD). UTC se usa sólo para la aritmética de días.
type Row = Record<string, string>;
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function stamp(date: Date) {
  return date.toISOString().slice(0, 10).replaceAll("-", "");
}

function parseDate(value: string) {
  if (!/^\d{8}$/.test(value)) throw new Error("Fecha GTFS inválida");
  const day = new Date(Date.UTC(+value.slice(0, 4), +value.slice(4, 6) - 1, +value.slice(6)));
  if (stamp(day) !== value) throw new Error("Fecha GTFS inexistente");
  return day;
}

export function serviceDay(now: Date, requested?: string) {
  const parts = new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", year: "numeric",
  }).formatToParts(now);
  const today = ["year", "month", "day"].map(key => parts.find(p => p.type === key)?.value).join("");
  const day = parseDate(requested ?? today);
  if (requested === undefined) {
    while (day.getUTCDay() === 0 || day.getUTCDay() === 6) day.setUTCDate(day.getUTCDate() + 1);
  }
  if ([0, 6].includes(day.getUTCDay())) throw new Error("Elegí una fecha de lunes a viernes");
  return { today, referenceDate: stamp(day), weekday: DAYS[day.getUTCDay()] };
}

export function selectServices(
  { today, referenceDate, weekday }: ReturnType<typeof serviceDay>,
  calendar: Row[],
  exceptions: Row[],
  info: Row[],
  used: Set<string>,
) {
  if (info.length > 1) throw new Error("Más de una fila en feed_info.txt");
  const { feed_start_date: start, feed_end_date: end } = info[0] ?? {};
  if (start) parseDate(start);
  if (end) parseDate(end);
  if ((start && (today < start || referenceDate < start)) ||
      (end && (today > end || referenceDate > end))) {
    throw new Error("Fuera de la vigencia de feed_info.txt");
  }

  const active = new Set<string>();
  const seen = new Set<string>();
  let last = "";
  for (const row of calendar) {
    const { service_id: id, start_date: from, end_date: to } = row;
    parseDate(from);
    parseDate(to);
    if (!id || seen.has(id) || from > to || DAYS.some(d => !["0", "1"].includes(row[d]))) {
      throw new Error("Servicio inválido o repetido en calendar.txt");
    }
    seen.add(id);
    if (!used.has(id)) continue;
    if (to > last && DAYS.some(d => row[d] === "1")) last = to;
    if (from <= referenceDate && referenceDate <= to && row[weekday] === "1") active.add(id);
  }

  const changes = new Set<string>();
  for (const { service_id: id, date, exception_type: type } of exceptions) {
    parseDate(date);
    const key = date + id;
    if (!id || changes.has(key) || !["1", "2"].includes(type)) {
      throw new Error("Excepción inválida o repetida en calendar_dates.txt");
    }
    changes.add(key);
    if (!used.has(id)) continue;
    if (type === "1" && date > last) last = date;
    if (date !== referenceDate) continue;
    if (type === "1") active.add(id);
    else active.delete(id);
  }

  // Una fecha manual dentro de un archivo histórico no renueva su vigencia.
  if (!last || last < today) throw new Error("Calendario ausente o vencido");
  if (!active.size) throw new Error("Sin servicios para la fecha de referencia");
  return active;
}
