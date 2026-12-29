import { migrarJuego, migrarPerfiles } from '../motor/migraciones'
import type { Juego, Partida, Perfil } from '../motor/tipos'
import { uid } from '../motor/utilidades'
import { CLAVES } from './claves'
import { CONFIG_POR_DEFECTO } from './tipos'
import type { AlmacenPersistente, Config } from './tipos'

async function leer<T>(almacen: AlmacenPersistente, clave: string): Promise<T | null> {
  await (colasEscritura.get(almacen) ?? Promise.resolve())
  const r = await almacen.get(clave)
  if (r.value === null) return null
  try {
    return JSON.parse(r.value) as T
  } catch (error) {
    throw new Error(`Los datos guardados en "${clave}" están dañados y no se han podido leer.`, { cause: error })
  }
}

/** Serializa todas las escrituras por almacén. Además de evitar escrituras
 * fuera de orden sobre una misma clave, permite que los lotes sean indivisibles
 * respecto a las escrituras normales de esta capa. */
const colasEscritura = new WeakMap<AlmacenPersistente, Promise<void>>()

function encolar<T>(almacen: AlmacenPersistente, operacion: () => Promise<T>): Promise<T> {
  const anterior = colasEscritura.get(almacen) ?? Promise.resolve()
  const actual = anterior.catch(() => undefined).then(operacion)
  colasEscritura.set(almacen, actual.then(() => undefined, () => undefined))
  return actual
}

/** true si se pudo escribir; false si el almacén falló. */
async function escribir(almacen: AlmacenPersistente, clave: string, valor: unknown): Promise<boolean> {
  return encolar(almacen, async () => {
    try {
      await almacen.set(clave, JSON.stringify(valor))
      return true
    } catch {
      return false
    }
  })
}

export interface ResultadoLoteAtomico {
  ok: boolean
  /** false indica que también falló al menos una restauración; requiere intervención. */
  rollbackOk: boolean
}

/** Escribe varias áreas como una sola operación lógica. Si una escritura falla,
 * restaura los valores previos antes de permitir nuevas escrituras. */
export async function guardarDatosAtomicos(
  almacen: AlmacenPersistente,
  cambios: { partidas?: Partida[]; perfiles?: Perfil[]; config?: Config },
): Promise<ResultadoLoteAtomico> {
  const entradas: [string, unknown][] = []
  if (cambios.partidas !== undefined) entradas.push([CLAVES.partidas, cambios.partidas])
  if (cambios.perfiles !== undefined) entradas.push([CLAVES.perfiles, cambios.perfiles])
  if (cambios.config !== undefined) entradas.push([CLAVES.config, cambios.config])
  if (!entradas.length) return { ok: true, rollbackOk: true }

  return encolar(almacen, async () => {
    const anteriores = new Map<string, string | null>()
    try {
      for (const [clave] of entradas) anteriores.set(clave, (await almacen.get(clave)).value)
    } catch {
      return { ok: false, rollbackOk: true }
    }

    const escritas: string[] = []
    try {
      for (const [clave, valor] of entradas) {
        escritas.push(clave)
        await almacen.set(clave, JSON.stringify(valor))
      }
      return { ok: true, rollbackOk: true }
    } catch {
      let rollbackOk = true
      for (const clave of escritas.reverse()) {
        try {
          await almacen.set(clave, anteriores.get(clave) ?? 'null')
        } catch {
          rollbackOk = false
        }
      }
      return { ok: false, rollbackOk }
    }
  })
}

export function normalizarPartidas(lista: Partida[]): Partida[] {
  return lista.map((p) => ({ ...p, id: p.id || uid() })).sort((a, b) => b.fecha.localeCompare(a.fecha))
}

/** Sin partidas guardadas todavía, devuelve `[]`: sembrar los datos de ejemplo (DEMO)
 * en el primer arranque es decisión de la app (Fase 3), no de este repositorio. */
export async function leerPartidas(almacen: AlmacenPersistente): Promise<Partida[]> {
  return (await leer<Partida[]>(almacen, CLAVES.partidas)) ?? []
}

/** Guarda tal cual se recibe — llamar a `normalizarPartidas` antes si hace falta
 * asegurar ids y el orden por fecha, igual que hacía `guardarPartidas()` en el original. */
export async function guardarPartidas(almacen: AlmacenPersistente, partidas: Partida[]): Promise<boolean> {
  return escribir(almacen, CLAVES.partidas, partidas)
}

export async function leerPerfiles(almacen: AlmacenPersistente): Promise<Perfil[]> {
  const datos = await leer<Record<string, unknown>[]>(almacen, CLAVES.perfiles)
  return migrarPerfiles(datos ?? [])
}

export async function guardarPerfiles(almacen: AlmacenPersistente, perfiles: Perfil[]): Promise<boolean> {
  return escribir(almacen, CLAVES.perfiles, perfiles)
}

export async function leerConfig(almacen: AlmacenPersistente): Promise<Config> {
  const datos = await leer<Partial<Config>>(almacen, CLAVES.config)
  return { ...CONFIG_POR_DEFECTO, ...(datos ?? {}) }
}

export async function guardarConfig(almacen: AlmacenPersistente, config: Config): Promise<boolean> {
  return escribir(almacen, CLAVES.config, config)
}

/** Reinicia `undo` (nunca se persiste) y `tIni` (para que el tiempo transcurrido no
 * salte por el rato que la app estuvo cerrada) al recuperar una partida en curso. */
export async function leerJuego(almacen: AlmacenPersistente, ahora: number = Date.now()): Promise<Juego | null> {
  const datos = await leer<Record<string, unknown>>(almacen, CLAVES.juego)
  if (!datos || !datos.j) return null
  const juego = migrarJuego({ ...datos, undo: [] })
  return { ...juego, tIni: ahora }
}

export async function guardarJuego(almacen: AlmacenPersistente, juego: Juego | null): Promise<boolean> {
  if (!juego) return escribir(almacen, CLAVES.juego, null)
  const { undo: _undo, ...limpio } = juego
  return escribir(almacen, CLAVES.juego, limpio)
}
