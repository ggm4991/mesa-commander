# Mesa Commander

Aplicación para partidas de Magic: The Gathering en formato Commander, con contador de vidas, herramientas de mesa, registro y clasificación.

## Aplicación vigente

La única aplicación activa es **React + TypeScript + Vite + Capacitor**.
La entrada web es `index.html`, que carga `src/main.tsx`. Vite genera
`dist/` y Capacitor utiliza ese directorio para empaquetar Android.

La implementación original se conserva únicamente en `docs/legado/app.html`.
Es una referencia histórica: no forma parte del build ni debe recibir cambios
funcionales. El antiguo directorio `pruebas/` se retira; las pruebas activas
viven en `tests/`.

## Comandos

```bash
npm install
npm run dev
npm run build
npm test
npm test -- tests/registro
npm run lint
```

Hace falta Node 22 (fijado en `package.json` mediante Volta).

### Android
```bash
npm run build
npx cap sync android
cd android
./gradlew.bat assembleDebug
```
Se necesita el SDK de Android y JDK 21. El APK de depuración se genera en
`android/app/build/outputs/apk/debug/app-debug.apk`. Publicar en Play Store
requiere configurar una firma de release. iOS requiere macOS y Xcode.

## Convenciones
- Nombres de funciones, variables y textos en español; nombres oficiales de
  cartas y comandantes se conservan en inglés.
- Los comentarios explican el porqué o una restricción no evidente, no repiten
  lo que ya expresa el código.
- Verificar las reglas de Magic en las Reglas Completas o fuentes fiables.
  Indicar el número de regla cuando una decisión dependa de ella.
- Documentar decisiones no triviales en `docs/decisiones/NNNN-titulo.md`,
  usando `0000-plantilla.md`.
- Registrar cambios funcionales en `docs/CHANGELOG.md`.

## Estructura de src/
1. **`motor/`** — motor TypeScript puro, sin DOM, React ni almacenamiento
   (ADR 0004).
2. **`almacenamiento/`** — contrato `AlmacenPersistente`, adaptadores de
   memoria y Capacitor, claves, repositorio y migraciones (ADR 0005).
3. **`componentes/`** — iconos, componentes comunes y componentes de mesa.
4. **`contextos/`** — almacén activo y hooks de perfiles/configuración.
5. **`tablero/`** — estado de partida, controles, temporizador, asientos y UI.
6. **`registro/`** — validación, partidas, clasificación derivada, filtros y
   copias de seguridad.
7. **`paginas/`** — previa, tablero y registro.
8. **`red/`** — integración con Scryfall y cachés.
9. **`sync/`** — diseño preliminar; la sincronización aún no está implementada.

## Invariantes
- **El registro es la fuente de verdad.** La clasificación se recalcula desde
  las partidas mediante `src/registro/calcularJugadores.ts`; no duplicar
  contadores acumulados.
- **El daño de comandante se registra por comandante**, no solo por jugador.
  Las claves de `jugador.dmg` son `"asiento:hueco"`; un jugador puede recibir
  daño de su propio comandante si se lo han robado (regla 903.10a).
- **`turno === null` significa que la partida espera** a que alguien toque
  su asiento. Todo acceso al jugador del turno debe contemplarlo.
- **El tiempo del turno se acumula en `acum`.** Pausar no cierra el turno.
- **Las mutaciones que deban poder deshacerse toman una foto previa.** El
  motor es puro; `useJuegoEnCurso` decide entre `mutar()` y
  `mutarSinFoto()` según ADR 0008. Los cambios de vida se agrupan cuando toca.
- **Los datos guardados se migran, no se descartan.** Ampliar
  `migrarJuego` y `migrarPerfiles` en `motor/migraciones.ts` al cambiar
  estructuras.
- **Los hooks que miden el DOM comparan antes de actualizar estado**, para
  evitar ciclos de render (ADR 0009).
- **El estado derivado de props se corrige durante el render**, no con un
  efecto que no sincroniza un sistema externo (ADR 0010).

## Pruebas

`tests/` utiliza Vitest. Las pruebas del motor y almacenamiento no necesitan
DOM; componentes y páginas utilizan Testing Library con jsdom. Ejecutar
`npm test` antes de integrar cambios.

La suite no sustituye comprobaciones manuales de rotaciones reales, interacción
táctil, arrastre de la corona, sonido, instalación PWA y comportamiento nativo
de Capacitor.

## Próximos objetivos
- Reforzar la gestión de errores de persistencia antes de añadir sincronización.
- Diseñar identidades estables de jugadores y asientos.
- Implementar sincronización personal y partidas compartidas en tiempo real,
  conservando el modo individual y offline.
- Preparar una versión Android de release y evaluar iOS cuando haya macOS/Xcode.
- Ampliar el registro con estadísticas como quién elimina a quién.
