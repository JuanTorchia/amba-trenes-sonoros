/** Descarga y prepara un único día programado para el reproductor. */
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { LineDefinition } from "../lib/lines";
import { refresh } from "./gtfs";

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "data");

// Sin reemplazos confirmados. Ver #2 antes de agregar una fuente y su licencia.
const GTFS_SOURCES = [
  "https://datos.gob.ar/media/dataset/gtfs-trenes-amba.zip",
  "https://servicios.transporte.gob.ar/gtfs/sofse.zip",
];

interface ScheduleEntry {
  tripId: string;
  lineId: string;
  routeName: string;
  headsign: string;
  /** minuto del día en que arranca el viaje (0–1439) */
  startsAtMinute: number;
  /** duración estimada en minutos */
  durationMinutes: number;
}

export interface ScheduleFile {
  generatedAt: string;
  source: string;
  referenceDate?: string; // AAAAMMDD del servicio programado
  lines: LineDefinition[];
  trips: ScheduleEntry[];
}

refresh(DATA_DIR, GTFS_SOURCES, { referenceDate: process.argv[2] }).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
