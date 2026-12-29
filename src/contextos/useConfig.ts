import { useCallback, useEffect, useRef, useState } from 'react'
import { guardarConfig, leerConfig } from '../almacenamiento/repositorio'
import { useAviso } from '../componentes/comunes/contextoAviso'
import { CONFIG_POR_DEFECTO, type Config } from '../almacenamiento/tipos'
import { useAlmacen } from './AlmacenContexto'

export interface UseConfig {
  config: Config
  cargando: boolean
  actualizar: (cambios: Partial<Config>) => Promise<boolean>
}

export function useConfig(): UseConfig {
  const almacen = useAlmacen()
  const mostrarAviso = useAviso()
  const [errorLectura, setErrorLectura] = useState(false)
  const [config, setConfig] = useState<Config>(CONFIG_POR_DEFECTO)
  const [cargando, setCargando] = useState(true)
  // Un ref además del estado: si `actualizar` se llama varias veces seguidas antes
  // de que React vuelva a renderizar, cada llamada tiene que partir del último
  // valor real, no de la `config` que capturó el render en curso.
  const configRef = useRef(config)

  useEffect(() => {
    let cancelado = false
    leerConfig(almacen).then((leida) => {
      if (!cancelado) {
        configRef.current = leida
        setConfig(leida)
        setCargando(false)
      }
    }).catch(() => {
      if (!cancelado) {
        setErrorLectura(true)
        setCargando(false)
        mostrarAviso('No se pudo leer la configuración. No se permitirán cambios para evitar sobrescribirla.')
      }
    })
    return () => {
      cancelado = true
    }
  }, [almacen, mostrarAviso])

  const actualizar = useCallback(
    async (cambios: Partial<Config>) => {
      if (errorLectura) {
        mostrarAviso('No se puede modificar la configuración mientras no pueda leerse el almacenamiento.')
        return false
      }
      const anterior = configRef.current
      const nueva = { ...anterior, ...cambios }
      const guardada = await guardarConfig(almacen, nueva)
      if (!guardada) {
        mostrarAviso('No se pudo guardar la configuración.')
        return false
      }
      configRef.current = nueva
      setConfig(nueva)
      return true
    },
    [almacen, errorLectura, mostrarAviso],
  )

  return { config, cargando, actualizar }
}
