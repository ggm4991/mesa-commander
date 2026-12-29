# Auditoría estática de seguridad y mantenimiento

Fecha: 2026-12-29

## Resumen ejecutivo

No se han encontrado contraseñas, tokens de acceso, claves privadas ni API keys
en los archivos de código, configuración y documentación examinados. Esto es
una revisión estática, no una certificación ni un escaneo forense exhaustivo de
cada blob histórico.

Sí hay una exposición de privacidad confirmada: el repositorio es público y
los 37 commits consultados incluyen una dirección de correo personal en los
metadatos del autor. No se reproduce aquí. El correo que aparece una vez en
`package-lock.json` corresponde a los metadatos de un mantenedor de una
dependencia, no al autor del repositorio.

El riesgo técnico más importante no es una filtración de credenciales actual,
sino la posibilidad de perder partidas por errores de persistencia que se
silencian.

## Alcance y límites

- Repositorio público: `ggm4991/mesa-commander`.
- Snapshot de referencia: `main`, commit `6f7a1704841c8c3f438ebe3f236877be33e25b14`.
- Árbol consultado: 341 entradas, sin truncamiento.
- Revisados código de aplicación, almacenamiento, importación/exportación,
  configuración web/Android, dependencias declaradas, documentación de
  sincronización, aplicación monolítica histórica y metadatos de 37 commits.
- Se buscaron patrones habituales de contraseñas, tokens, claves privadas,
  JWT, claves de proveedores y direcciones de correo.
- GitHub Code Search devolvió resultados incompletos; por tanto, un resultado
  vacío no se interpreta como prueba de ausencia.
- No se ejecutaron `npm audit`, tests, lint, build ni compilación Android.
  No se pudo comprobar el estado de alertas privadas de Dependabot/secret
  scanning ni la protección de ramas.

## Hallazgos

### P1 — Riesgo alto: una partida puede borrarse aunque falle el guardado del historial

En `src/paginas/Tablero.tsx`, `guardarComoPartida()` espera a
`guardarPartidas()`, pero no comprueba su booleano de resultado. Después llama
a `guardarJuego(almacen, null)`, que elimina la partida en curso. Si falla la
escritura del historial, se puede perder la partida completa.

**Acción:** no borrar el estado en curso hasta confirmar el guardado del
historial. Si falla, conservar la partida y mostrar un error recuperable.

### P1 — Riesgo alto: los fallos de lectura se confunden con un almacén vacío

En `src/almacenamiento/repositorio.ts`, la función privada `leer()` captura
cualquier excepción —incluido JSON corrupto o un error del dispositivo— y
devuelve `null`. Las funciones públicas lo convierten en listas vacías o
configuración por defecto. La aplicación no distingue entre «nunca hubo datos»
y «no puedo leer los datos existentes»; una escritura posterior podría
sobrescribir información que no se pudo leer.

**Acción:** separar ausencia de datos, error de lectura y corrupción. Propagar
el error al estado de UI y bloquear operaciones destructivas hasta recuperar o
exportar los datos.

### P1 — Riesgo alto: las escrituras locales no tienen un tratamiento uniforme

- `src/tablero/useJuegoEnCurso.ts` invoca `guardarJuego()` sin esperar ni
  manejar el resultado.
- `src/contextos/useConfig.ts` y `usePerfiles.ts` ignoran el booleano de
  las funciones de guardado.
- `src/paginas/Previa.tsx` inicia la partida aunque no se haya confirmado su
  persistencia.
- `src/paginas/Registro.tsx` actualiza la UI de forma optimista y varios
  flujos muestran mensajes de éxito aunque la escritura haya fallado.
- La importación/reemplazo y la combinación escriben partidas, perfiles y
  configuración por separado; pueden quedar aplicadas solo parcialmente.

**Acción:** definir un contrato único de resultado/error, centralizar avisos,
serializar escrituras cuando corresponda y hacer que los flujos críticos
confirmen todas las escrituras antes de anunciar éxito. Para una operación
multiclave, implementar recuperación o un pequeño protocolo transaccional.

### P2 — Validación incompleta de copias de seguridad importadas

`src/registro/copiaSeguridad.ts` valida las partidas, pero no aplica un
esquema completo a perfiles ni a configuración. Tampoco limita el tamaño del
archivo antes de leerlo entero. `migrarPerfiles()` hace conversiones por
casts, no una validación de estructura estricta.

La importación es iniciada por el usuario y React escapa el texto al mostrarlo,
por lo que no he confirmado una vulnerabilidad XSS. El riesgo observado es
integridad de datos, errores de ejecución y consumo excesivo de memoria con
archivos anormalmente grandes.

**Acción:** validar todo el paquete (formato, límites, perfiles, mazos y
configuración), fijar un tamaño máximo y rechazar estructuras inesperadas antes
de escribir nada.

### P2 — Privacidad: los datos locales de Android pueden entrar en copias del sistema

`android/app/src/main/AndroidManifest.xml` tiene
`android:allowBackup="true"`. La app almacena nombres de jugadores, perfiles,
mazos e historial mediante Preferences; estos datos pueden formar parte de la
copia de seguridad del sistema Android.

Hoy no hay tokens ni contraseñas en ese almacén, así que no es una filtración
de credenciales. Sí es una decisión de privacidad que conviene documentar. No
se desactiva aquí para no eliminar sin más la posibilidad de recuperar los
datos al cambiar de dispositivo.

**Acción antes de implementar Auth:** excluir tokens y secretos de las reglas
de backup o almacenarlos en Keychain/Keystore mediante almacenamiento seguro.
No guardar tokens de Supabase en Preferences sin revisar esta decisión.

### P2 — Android FileProvider expone un ámbito más amplio del necesario

`android/app/src/main/res/xml/file_paths.xml` declaraba un
`external-path` con `path="."`, que permite generar URIs compartibles para
una parte muy amplia del almacenamiento externo. El proveedor no está
exportado y concede permisos URI, lo que reduce la exposición; aun así, el
código actual solo escribe la copia temporal en `Directory.Cache`.

**Acción aplicada en esta rama:** limitar FileProvider al directorio de caché
que usa la exportación actual. Hay que validar el flujo de compartir en un
dispositivo Android real.

### P2 — Protección de secretos en Git insuficiente

El `.gitignore` raíz no excluía ficheros `.env`, tokens de npm ni formatos
habituales de claves/certificados. En `android/.gitignore`, las exclusiones
de keystores y `google-services.json` estaban comentadas.

No se encontraron esos ficheros en el árbol actual. Eso no protege frente a
una futura incorporación accidental.

**Acción aplicada en esta rama:** añadir exclusiones para entornos locales,
credenciales npm, keystores, certificados, perfiles de firma y
`google-services.json`. Esto no retira secretos que ya estuvieran versionados;
si alguno aparece en el futuro, hay que revocarlo/rotarlo además de limpiar Git.

### P2 — Ejemplo de función SECURITY DEFINER incompleto para producción

`src/sync/README.md` incluye una función ilustrativa
`SECURITY DEFINER` para Supabase que no fija un `search_path` seguro ni
muestra una revocación explícita de ejecución a `PUBLIC` y concesión solo a
los roles necesarios. El documento dice que el SQL es orientativo y no está
listo para ejecutarse; no hay código Supabase activo en el proyecto.

**Acción antes de implementar:** usar un `search_path` cerrado (idealmente
vacío) y nombres de esquema explícitos, restringir `EXECUTE`, revisar el
propietario de la función y probar RLS con usuarios distintos. Nunca incluir
`service_role` en el cliente.

### P2 — Correo del autor visible en el historial Git público

Los 37 commits consultados exponen la misma dirección de correo personal en
sus metadatos. Cambiar el ajuste de privacidad de GitHub y configurar
`user.email` con la dirección `noreply` evita nuevas exposiciones, pero no
modifica commits anteriores.

**Acción:** configurar el correo privado de GitHub y el correo de Git local.
Reescribir el historial antiguo es una operación destructiva para clones y
ramas compartidas; no se hace sin autorización expresa.

### P3 — Falta automatización de seguridad y calidad

No aparece una carpeta `.github/workflows/` ni configuración de Dependabot.
Por tanto, el repositorio no muestra CI versionada que ejecute tests, lint y
build, ni actualizaciones automatizadas de dependencias.

**Acción:** añadir CI con `npm ci`, `npm test`, `npm run lint`,
`npm run build`; activar Dependabot y, si el plan lo permite, secret scanning
y protección de ramas. Ejecutar `npm audit` y revisar alertas de dependencias
antes de publicar.

### P3 — Política CSP y privacidad de servicios externos

No se ve una Content Security Policy configurada en el HTML ni una
configuración de cabeceras del servidor. La app carga Google Fonts y consulta
Scryfall. Esas solicitudes revelan al proveedor la IP y metadatos habituales
de conexión; los nombres de cartas consultados también se envían a Scryfall.
No se observa telemetría propia ni envío del historial de partidas.

**Acción:** configurar CSP como cabecera HTTP en el alojamiento, permitiendo
solo los orígenes necesarios (`self`, Scryfall y Google Fonts). Añadir una
nota de privacidad que explique las solicitudes externas y la exportación
manual de datos.

## Limpieza de código y dependencias

- `src/motor/clasificacion.ts` duplicaba la clasificación implementada y
  usada por la UI en `src/registro/calcularJugadores.ts`. El módulo antiguo
  solo estaba importado por su propio test. Esta rama elimina la copia y el
  test duplicado; la suite de `src/registro/calcularJugadores.ts` cubre
  estadísticas, puntos, empate, comandante principal y turnos largos.
- `src/motor/index.ts` y `src/almacenamiento/index.ts` son barriles de
  exportación que no se importan desde el código actual. Se conservan porque
  pueden ser puntos de entrada intencionados, no código muerto confirmado.
- No he confirmado dependencias npm sin uso: las dependencias directas
  examinadas tienen consumidores en aplicación, configuración o tests.
- `tsconfig.app.json` activa `noUnusedLocals` y
  `noUnusedParameters`, lo que ayuda con símbolos locales, pero no detecta
  todos los exports públicos sin referencias.
- Hay selectores CSS repetidos en `src/index.css`; varios pueden ser
  sobrescrituras deliberadas en media queries. No se eliminan reglas sin
  comprobación visual en navegador.
- Faltan pruebas unitarias específicas para el sonido, el arrastre de corona
  y los hooks de pulsación larga. La checklist manual cubre parte de la
  interacción, pero no sustituye pruebas de regresión.

## Plan de remediación recomendado

1. Resolver el contrato de lectura/escritura y la pérdida de partidas antes
   de cualquier sincronización o autenticación.
2. Añadir validación estricta y límites a la importación JSON.
3. Ejecutar `npm audit`, tests, lint, build y compilación Android.
4. Añadir pruebas para arrastre, pulsación larga y alarma.
5. Activar CI, Dependabot y protecciones de GitHub.
6. Antes de Supabase: almacenamiento seguro de sesión, reglas de backup,
   RLS exhaustiva y funciones SECURITY DEFINER endurecidas.
7. Si se desea ocultar el correo histórico, decidir expresamente si compensa
   reescribir todo el historial Git.

## Estado de las acciones en esta rama

- [x] Añadir exclusiones para secretos locales y firmas Android.
- [x] Reducir los paths compartibles del FileProvider al directorio de caché.
- [x] Retirar la implementación duplicada de clasificación y su test duplicado.
- [x] Documentar hallazgos, prioridades y límites de la auditoría.
- [ ] Ejecutar tests, lint, build, npm audit y compilación Android.
- [ ] Corregir el manejo de errores de persistencia en una tarea específica.
