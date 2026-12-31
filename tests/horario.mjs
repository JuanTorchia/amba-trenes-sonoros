// Horario de prueba para dos líneas ficticias. La hora de consulta es local.
const lines = [
  { id: "sur", name: "Sur", synth: "sine" },
  { id: "norte", name: "Norte", synth: "square" },
];

function trip(tripId, line, startsAtMinute, durationMinutes) {
  return {
    tripId, lineId: line.id, routeName: line.name, headsign: "Terminal",
    startsAtMinute, durationMinutes,
  };
}

export default {
  generatedAt: "2026-01-02T00:00:00Z",
  source: "synthetic",
  lines,
  trips: [
    trip("a", lines[0], 480, 10),
    trip("b", lines[1], 485, 5),
    trip("c", lines[0], 490, 1),
  ],
};
