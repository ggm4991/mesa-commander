# Mesa Commander

Aplicación para partidas de Magic: The Gathering en formato Commander: contador de vidas, herramientas de mesa e historial.

## Requisitos
- Node.js 22 (fijado en `package.json` mediante Volta).
- npm.

## Desarrollo
```bash
npm install
npm run dev
```

## Comprobaciones
```bash
npm test                 # suite completa de Vitest
npm test -- tests/motor  # pruebas de un directorio
npm run lint             # oxlint sobre src/ y tests/
npm run build            # TypeScript + build de Vite
npm run preview          # sirve dist/
```

## Android
```bash
npm run build
npx cap sync android
cd android
./gradlew.bat assembleDebug
```
Requiere SDK de Android y JDK 21. El APK se genera en
`android/app/build/outputs/apk/debug/app-debug.apk`.

## Aplicación web instalable
El build incluye la configuración PWA. Despliega `dist/` en un servidor HTTPS
compatible para probar la instalación web.

## Arquitectura
- `src/motor/`: reglas y estado de partida, independientes de React.
- `src/almacenamiento/`: persistencia local y migraciones.
- `src/componentes/`, `src/tablero/` y `src/paginas/`: interfaz.
- `src/registro/`: historial, clasificación y copias de seguridad.
- `src/red/`: integración con Scryfall.
- `src/sync/`: diseño preliminar de sincronización.
- `tests/`: pruebas con Vitest y Testing Library.

La implementación original se conserva en `docs/legado/app.html`; no forma
parte del build ni del flujo de desarrollo. Consulta [CLAUDE.md](CLAUDE.md)
para las convenciones e invariantes y `docs/decisiones/` para los ADR.
