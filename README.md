# AMBA Trenes Sonoros

> Música generativa a partir de los horarios GTFS públicos de los ferrocarriles del AMBA.
> Cada línea tiene su timbre. Cada viaje su nota. Todo junto es una pieza que nunca suena igual dos veces.

**Demo en vivo →** https://amba-trenes-sonoros.vercel.app

**Post con el detrás de escena →** https://juanchi.dev/es/blog/datos-abiertos-transporte-creatividad-datos-publicos-trenes-buenos-aires

[![CI](https://github.com/JuanTorchia/amba-trenes-sonoros/actions/workflows/ci.yml/badge.svg)](https://github.com/JuanTorchia/amba-trenes-sonoros/actions/workflows/ci.yml)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](package.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Demo](https://img.shields.io/badge/demo-live-0f766e)](https://amba-trenes-sonoros.vercel.app)

[![Captura real de AMBA Trenes Sonoros con siete líneas activas](docs/assets/amba-trenes-sonoros-live.png)](https://amba-trenes-sonoros.vercel.app)

---

## Qué es esto

Un experimento de **sonificación de datos abiertos**. Tomamos los horarios programados (GTFS estático) de los ferrocarriles argentinos — Sarmiento, Mitre, Roca, San Martín, Belgrano Norte, Belgrano Sur, Urquiza — y los convertimos en música en vivo dentro del browser.

Cada tren que *debería* estar circulando en un minuto dado dispara una nota en una escala pentatónica. El resultado es una pieza colectiva que cambia según la hora del día: calma al amanecer, densa en hora pico, silenciosa de madrugada.

## Por qué existe

Porque el [experimento original de Alexander Chen con el metro de NY](https://www.mta.info/news-signage-subway/2014/04/23/signals-train) usa un feed GPS en tiempo real que en Argentina **no tenemos públicamente**. En vez de abandonar la idea, decidimos hacer lo que los datos disponibles permiten y decirlo con total honestidad.

Es también un ejemplo de **pensamiento arquitectónico bajo restricciones reales**: ¿qué hacés cuando la fuente ideal no existe? ¿Te rendís o rediseñás el problema?

## Cómo correrlo local

```bash
pnpm install
pnpm gtfs:fetch   # intenta actualizar data/schedule.json con un día programado
pnpm dev          # http://localhost:3000
```

Mientras se busca una fuente pública vigente con licencia explícita ([#2](https://github.com/JuanTorchia/amba-trenes-sonoros/issues/2)), el horario incluido es sintético. Si ninguna descarga es utilizable se conserva el archivo anterior. Sólo se genera una muestra si el archivo falta.

Para un GTFS válido, `referenceDate` indica el día programado en formato AAAAMMDD. Por defecto se toma la fecha de Buenos Aires o, en fin de semana, el lunes siguiente. Podés indicar otra fecha de lunes a viernes con `pnpm gtfs:fetch AAAAMMDD`. La fecha elegida debe tener servicio y el feed debe seguir vigente el día de ejecución. El reproductor recorre ese día fijo, sin inferir posiciones reales.

Con Node 22.18+ y las dependencias instaladas, `node --test tests/gtfs.test.mjs` verifica la actualización con ZIPs sintéticos en un directorio temporal, sin red.

La salida esperada es `data/schedule.json` con `source`, `generatedAt`, `lines` y
`trips`. Para entender el formato sin descargar todo el GTFS, usá el
[ejemplo mínimo comentado](examples/README.md).

## Escuchar con el teclado

- Con Tab llegás a **Escuchar el AMBA**. Pulsá Enter o Espacio para iniciar o
  pausar. El navegador puede bloquear el inicio automático del audio. Abrir la
  página no inicia la reproducción.
- Con Espacio desmarcá **Seguir hora actual**. Pasá con Tab a **Hora programada**
  y usá las flechas para avanzar o retroceder un minuto. Inicio y Fin llevan a
  00:00 y 23:59. Volvé a marcar la casilla para recuperar la hora local.
- Cada línea tiene su propio botón **Silenciar**. Pulsado significa silenciada.
  Mientras esté así, Tab salta el volumen de esa línea. Al reactivarla, recuperás
  el nivel anterior. Las flechas cambian el volumen de a un decibel.

El reloj recorre un día de servicio programado. Los trenes no se ubican por GPS.
[Prueba de teclado en Chromium](CONTRIBUTING.md#probar-los-controles-en-chromium).

## Deploy (Vercel)

Este proyecto es **100% estático** una vez construido. El `prebuild` genera el schedule en JSON y el runtime lo consume sin tocar la red.

```bash
vercel
```

No hace falta configurar variables de entorno.

## Documentación arquitectónica

- [`docs/00-contexto.md`](docs/00-contexto.md) — De dónde viene la idea y por qué nos obsesionamos con ella
- [`docs/01-decisiones.md`](docs/01-decisiones.md) — ADRs: por qué GTFS estático, por qué Tone.js, por qué browser-only
- [`docs/02-arquitectura.md`](docs/02-arquitectura.md) — Flujo de datos completo con diagrama
- [`docs/03-modelo-de-datos.md`](docs/03-modelo-de-datos.md) — Cómo funciona GTFS y qué archivos usamos
- [`docs/04-sonificacion.md`](docs/04-sonificacion.md) — La teoría musical detrás del mapeo tren→nota
- [`docs/05-limitaciones.md`](docs/05-limitaciones.md) — Por qué no es tiempo real y qué significa
- [`docs/06-como-extender.md`](docs/06-como-extender.md) — Sumar líneas, cambiar escala, contribuir

## Stack

- **Next.js 15** (App Router, Server Components por defecto)
- **React 19**
- **TypeScript** estricto
- **Tailwind CSS v4**
- **Tone.js** (síntesis en browser)
- **Framer Motion** (transiciones de la lista de trenes)

Compatibilidad: Node.js 22+, pnpm 9.12.3 y un browser moderno con Web Audio.
El audio sólo empieza después de una interacción explícita del usuario.

## Licencia

MIT. El código es tuyo, los datos son públicos, la música es colectiva.

Hecho con 🎧 por [Juan Torchia](https://juanchi.dev) · Buenos Aires, 2026.
