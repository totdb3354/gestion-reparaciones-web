import { api } from '@/shared/api/client'
import type { IdColorCuenta } from './colores'

/** PUT /api/usuarios/yo/color: guarda el color de la cuenta con la que se ha entrado. Lanza si falla. */
export async function guardarColorCuenta(color: IdColorCuenta): Promise<void> {
  await api.PUT('/api/usuarios/yo/color', { body: { color } })
}
