# Contribuir

Instalá Node.js 22+, activá pnpm 9.12.3 y ejecutá `pnpm install --frozen-lockfile`, `pnpm gtfs:fetch` y `pnpm build`. Los cambios de datos deben conservar la distinción entre horario programado y posición real.

Usá fixtures sintéticas en issues y tests. No publiques credenciales, datos personales ni feeds obtenidos mediante acuerdos privados. Explicá qué comando corriste y qué cambió en la sonificación o en el contrato de datos.

## Pruebas sin audio

Con Node.js 22.15+ podés correr `node --test tests/sonificacion.test.mjs` (o `pnpm test`).
La prueba carga los módulos TypeScript directamente y usa `node:module` para sustituir
el horario y Tone por una muestra sintética y un registro de llamadas. No hace falta
instalar dependencias, bajar el GTFS ni conectar parlantes. Verifica qué notas se
piden y para qué línea. La calidad del sonido y el inicio de audio en el navegador
se prueban aparte.
