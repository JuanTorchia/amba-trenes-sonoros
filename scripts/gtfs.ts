import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import AdmZip from "adm-zip";
import { LINES, findLineForRouteName, type LineDefinition } from "../lib/lines";
import type { ScheduleFile } from "./build-gtfs";
import { FALLBACK_SCHEDULE } from "./fallback-data";
import { selectServices, serviceDay } from "./service-day";

function parseCsv(content: string): Record<string, string>[] {
  const lines = content.trim().split(/\r?\n/);
  const headers = lines[0].split(",").map((h) => h.replace(/"/g, "").trim());
  return lines.slice(1).map((line) => {
    const values = splitCsvLine(line);
    if (values.length !== headers.length) throw new Error("Fila CSV incompleta");
    return Object.fromEntries(headers.map((h, i) => [h, (values[i] ?? "").replace(/"/g, "").trim()]));
  });
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (const ch of line) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  if (inQuotes) throw new Error("Comillas CSV sin cerrar");
  out.push(cur);
  return out;
}

function hhmmssToMinutes(t: string): number {
  if (!/^\d{1,2}:[0-5]\d:[0-5]\d$/.test(t)) throw new Error("Hora GTFS inválida");
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function parseGtfs(bytes: Buffer, source: string, now: Date, requested?: string): ScheduleFile {
  const day = serviceDay(now, requested);
  const zip = new AdmZip(bytes);
  const rows = (name: string, optional = false) => {
    const entry = zip.getEntry(name);
    if (!entry && optional) return [];
    if (!entry || entry.isDirectory || !entry.header.size) throw new Error(`GTFS sin ${name}`);
    return parseCsv(entry.getData().toString("utf-8"));
  };

  const routes = new Map<string, LineDefinition>();
  for (const r of rows("routes.txt")) {
    const name = `${r.route_long_name ?? ""} ${r.route_short_name ?? ""}`.trim();
    const line = findLineForRouteName(name);
    if (line && r.route_id) routes.set(r.route_id, line);
  }

  const trips = rows("trips.txt").filter(t => routes.has(t.route_id));
  if (!trips.length || trips.some(t => !t.trip_id || !t.service_id)) {
    throw new Error("Sin viajes AMBA válidos");
  }
  const services = selectServices(
    day, rows("calendar.txt", true), rows("calendar_dates.txt", true),
    rows("feed_info.txt", true), new Set(trips.map(t => t.service_id)),
  );
  const selected = trips.filter(t => services.has(t.service_id));
  const ids = new Set(selected.map(t => t.trip_id));
  if (ids.size !== selected.length) throw new Error("Viaje repetido");

  const times = new Map<string, { start: number; end: number }>();
  for (const st of rows("stop_times.txt")) {
    if (!ids.has(st.trip_id)) continue;
    // Las paradas intermedias sin hora pueden omitirse.
    const time = st.departure_time || st.arrival_time;
    if (!time) continue;
    const minute = hhmmssToMinutes(time);
    const current = times.get(st.trip_id);
    if (current) {
      current.start = Math.min(current.start, minute);
      current.end = Math.max(current.end, minute);
    } else times.set(st.trip_id, { start: minute, end: minute });
  }

  const out = selected.map(t => {
    const line = routes.get(t.route_id)!;
    const interval = times.get(t.trip_id);
    if (!interval || interval.end <= interval.start) throw new Error("Viaje sin intervalo válido");
    return {
      tripId: t.trip_id,
      lineId: line.id,
      routeName: line.name,
      headsign: t.trip_headsign || "",
      startsAtMinute: interval.start % 1440,
      durationMinutes: interval.end - interval.start,
    };
  });

  return { generatedAt: now.toISOString(), source, referenceDate: day.referenceDate, lines: LINES, trips: out };
}

interface Options {
  referenceDate?: string;
  now?: Date;
  request?: typeof fetch;
}

export async function refresh(dir: string, sources: string[], options: Options = {}) {
  mkdirSync(dir, { recursive: true });
  const output = join(dir, "schedule.json");
  const request = options.request ?? fetch;

  for (const url of sources) {
    let bytes: Buffer;
    let schedule: ScheduleFile;
    try {
      const res = await request(url, {
        headers: { "User-Agent": "amba-trenes-sonoros/0.1" },
        signal: AbortSignal.timeout(15_000),
        redirect: "error",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (res.redirected || (res.url && res.url !== url)) throw new Error("Redirección inesperada");
      bytes = Buffer.from(await res.arrayBuffer());
      schedule = parseGtfs(bytes, res.url || url, options.now ?? new Date(), options.referenceDate);
    } catch (err) {
      console.warn(`[gtfs] ${url}: ${(err as Error).message}`);
      continue;
    }

    mkdirSync(join(dir, "raw"), { recursive: true });
    writeFileSync(join(dir, "raw", "gtfs.zip"), bytes);
    const temp = `${output}.${process.pid}.tmp`;
    try {
      writeFileSync(temp, JSON.stringify(schedule, null, 2));
      renameSync(temp, output);
    } finally {
      rmSync(temp, { force: true });
    }
    console.log(`[gtfs] ${schedule.referenceDate}: ${schedule.trips.length} viajes de ${schedule.source}`);
    return;
  }

  if (existsSync(output)) {
    console.log("[gtfs] sin fuente válida, conservando schedule.json");
    return;
  }
  console.log("[gtfs] sin fuente válida ni snapshot, usando datos sintéticos");
  writeFileSync(output, JSON.stringify(FALLBACK_SCHEDULE, null, 2));
}
