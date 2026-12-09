# Ejemplo mínimo de schedule

[`sample-schedule.json`](sample-schedule.json) muestra el contrato que consume la UI sin depender de la descarga GTFS. Los tres viajes sintéticos cubren madrugada, hora pico y noche.

Desde la raíz:

```bash
node -e 'const s=require("./examples/sample-schedule.json"); console.log(s.trips.map(t => `${t.routeName}: ${t.startsAtMinute}`).join("\n"))'
```

Salida esperada:

```text
Sarmiento: 300
Roca: 480
Mitre: 1380
```

`startsAtMinute` cuenta minutos desde medianoche y `durationMinutes` indica cuánto tiempo el viaje debe aparecer activo. Los IDs de línea deben existir en `lines`. El dataset es sintético y no representa servicio real.

Para regenerar datos reales o el fallback completo, ejecutá `pnpm gtfs:fetch`. CI valida este ejemplo y construye la aplicación con el mismo contrato.
