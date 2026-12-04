import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { api, type UsuarioVista } from '@/shared/api/client'

/** Prefijo de todo lo de usuarios: invalidarlo recarga la lista de Gestión › Usuarios y el filtro "Usuario..." de logs. */
export const CLAVE_USUARIOS = ['usuarios'] as const
export const CLAVE_LISTA_USUARIOS = ['usuarios', 'lista'] as const
/** La CLAVE_TECNICOS de modules/taller/api.ts (combos y listas de técnicos del resto de la web; cubre ['tecnicos','activos']
 *  por prefijo). Literal porque un módulo no importa de otro, como ['notificaciones'] en el 4b. */
export const CLAVE_TECNICOS_LITERAL = ['tecnicos'] as const

/** GET /api/usuarios (ADMIN, 1.4.0): las personas con sus roles marcados, sin los administradores (se gestionan fuera de
 *  la aplicación), ordenadas por nombre en el servidor. Sin diálogo global de error (la página pinta "Error al cargar los
 *  usuarios." en su línea y el filtro de logs falla en silencio) y sin recarga por foco ni sondeo (spec 6, §7). */
export function useUsuarios(opciones: { habilitada?: boolean } = {}): UseQueryResult<UsuarioVista[]> {
  return useQuery({
    queryKey: CLAVE_LISTA_USUARIOS,
    queryFn: async () => (await api.GET('/api/usuarios')).data ?? [],
    enabled: opciones.habilitada ?? true,
    meta: { silenciarError: true },
    refetchOnWindowFocus: false,
  })
}
