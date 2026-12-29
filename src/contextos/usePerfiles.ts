import { useCallback, useEffect, useRef, useState } from 'react'
import { guardarPerfiles, leerPerfiles } from '../almacenamiento/repositorio'
import { useAviso } from '../componentes/comunes/contextoAviso'
import type { Perfil } from '../motor/tipos'
import { useAlmacen } from './AlmacenContexto'

export interface UsePerfiles {
  perfiles: Perfil[]
  cargando: boolean
  guardarTodos: (perfiles: Perfil[]) => Promise<boolean>
  adoptar: (perfiles: Perfil[]) => void
}

/** Carga los perfiles al montar y expone cómo volver a guardarlos todos, igual que
 * `PERFILES`/`guardarPerfiles()` en app.html pero como estado de React. */
export function usePerfiles(): UsePerfiles {
  const almacen = useAlmacen()
  const mostrarAviso = useAviso()
  const errorLecturaRef = useRef(false)
  const colaGuardadoRef = useRef<Promise<void>>(Promise.resolve())
  const [perfiles, setPerfiles] = useState<Perfil[]>([])
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    let cancelado = false
    leerPerfiles(almacen).then((leidos) => {
      if (!cancelado) {
        setPerfiles(leidos)
        setCargando(false)
      }
    }).catch(() => {
      if (!cancelado) {
        errorLecturaRef.current = true
        setCargando(false)
        mostrarAviso('No se pudieron leer los perfiles. No se permitirán cambios para evitar sobrescribirlos.')
      }
    })
    return () => {
      cancelado = true
    }
  }, [almacen, mostrarAviso])

  const guardarTodos = useCallback(
    (nuevos: Perfil[]) => {
      const operacion = colaGuardadoRef.current.then(async () => {
        if (cargando) {
          mostrarAviso('Espera a que termine la carga de los perfiles antes de modificarlos.')
          return false
        }
        if (errorLecturaRef.current) {
          mostrarAviso('No se pueden modificar los perfiles mientras no pueda leerse el almacenamiento.')
          return false
        }
        const guardados = await guardarPerfiles(almacen, nuevos)
        if (!guardados) {
          mostrarAviso('No se pudieron guardar los perfiles.')
          return false
        }
        setPerfiles(nuevos)
        return true
      })
      colaGuardadoRef.current = operacion.then(() => undefined, () => undefined)
      return operacion
    },
    [almacen, cargando, mostrarAviso],
  )

  const adoptar = useCallback((nuevos: Perfil[]) => {
    setPerfiles(nuevos)
  }, [])

  return { perfiles, cargando, guardarTodos, adoptar }
}
