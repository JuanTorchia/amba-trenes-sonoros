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

## Probar los controles en Chromium

En una copia con `data/schedule.json` sintético (`source` empieza con
`fallback-synthetic`), instalá las dependencias y usá el build directo de Next.
Así evitás que `prebuild` intente actualizar los horarios.

```sh
pnpm exec next build
pnpm exec next start --hostname 127.0.0.1 --port 3000
```

En otra terminal, con Node 22.18+ y Chromium instalado, corré
`node --test tests/controles.browser.mjs`. Si el ejecutable no se llama
`chromium`, indicá la ruta en `CHROME_BIN`. Al terminar, detené Next con Ctrl+C.

La prueba abre un perfil temporal con la salida de audio silenciada. Recorre
los controles con el teclado y consulta los nombres, el foco, los valores
numéricos y los estados en el árbol de accesibilidad. Verifica el texto de
hora y dB en el atributo `aria-valuetext` del control enfocado. No mide la
salida de audio ni comprueba cómo pronuncia esos valores un lector de pantalla.

Para una pasada manual con un lector, empezá en pausa. Desmarcá «Seguir hora
actual», avanzá hasta 00:01 y volvé al reloj. Bajá un paso el volumen de
Sarmiento. Silenciá la línea, comprobá que Tab salta su volumen y reactivala.
Revisá si se anuncian el nombre de la línea, el estado del botón y el nivel
conservado de −1 dB. Anotá navegador, lector y qué escuchaste.
