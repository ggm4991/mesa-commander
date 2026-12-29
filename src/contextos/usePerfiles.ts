import { useCallback, useEffect, useState } from 'react'
import { guardarPerfiles, leerPerfiles } from '../almacenamiento/repositorio'
import { useAviso } from '../componentes/comunes/contextoAviso'
import type { Perfil } from '../motor/tipos'
import { useAlmacen } from './AlmacenContexto'

export interface UsePerfiles {
  perfiles: Perfil[]
  cargando: boolean
  guardarTodos: (perfiles: Perfil[]) => Promise<boolean>
}

/** Carga los perfiles al montar y expone cómo volver a guardarlos todos, igual que
 * `PERFILES`/`guardarPerfiles()` en app.html pero como estado de React. */
export function usePerfiles(): UsePerfiles {
  const almacen = useAlmacen()
  const mostrarAviso = useAviso()
  const [errorLectura, setErrorLectura] = useState(false)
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
        setErrorLectura(true)
        setCargando(false)
        mostrarAviso('No se pudieron leer los perfiles. No se permitirán cambios para evitar sobrescribirlos.')
      }
    })
    return () => {
      cancelado = true
    }
  }, [almacen, mostrarAviso])

  const guardarTodos = useCallback(
    async (nuevos: Perfil[]) => {
      if (errorLectura) {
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
    },
    [almacen, errorLectura, mostrarAviso],
  )

  return { perfiles, cargando, guardarTodos }
}
