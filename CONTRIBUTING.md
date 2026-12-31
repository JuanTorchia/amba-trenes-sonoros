# Contribuir

Instalá Node.js 22+, activá pnpm 9.12.3 y ejecutá `pnpm install --frozen-lockfile`, `pnpm gtfs:fetch` y `pnpm build`. Los cambios de datos deben conservar la distinción entre horario programado y posición real.

Usá fixtures sintéticas en issues y tests. No publiques credenciales, datos personales ni feeds obtenidos mediante acuerdos privados. Explicá qué comando corriste y qué cambió en la sonificación o en el contrato de datos.

## Pruebas sin audio ni descargas de horarios

Con Node.js 22.18+ y las dependencias instaladas, corré `pnpm test` para probar
la sonificación y la actualización GTFS. También podés correr cada parte por separado.

- `node --test tests/sonificacion.test.mjs` funciona sin instalar dependencias.
  Usa un horario sintético y registra las llamadas a Tone para verificar qué notas
  se piden y con qué mezcla. La calidad del sonido y el inicio del audio en el
  navegador se prueban aparte.
- `node --test tests/gtfs.test.mjs` requiere `pnpm install --frozen-lockfile`
  porque usa `adm-zip` para crear y leer archivos sintéticos. Usa respuestas HTTP
  simuladas y directorios temporales. El horario del proyecto queda intacto.
