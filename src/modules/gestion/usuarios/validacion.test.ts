import { describe, expect, it } from 'vitest'
import type { UsuarioVista } from '@/shared/api/client'
import {
  cuerpoAlta, duplicadosEnVivo, MSG_CAMPOS, MSG_NOMBRE_DUPLICADO, MSG_RENDIMIENTO_CON_TECNICO, MSG_SIN_ROLES, MSG_TECNICO_CON_RENDIMIENTO,
  MSG_USUARIO_DUPLICADO, motivoIncompatible, ROLES_PANTALLA, rolesDePantalla, validarAlta,
} from './validacion'

const lista: UsuarioVista[] = [
  { idUsu: 11, nombre: 'Persona A', nombreUsuario: 'usuario-a', roles: ['TECNICO'], activo: true, idTec: 21, esGlass: false, esEstadistica: true, papelEstadistica: null, horarioDesde: null, horarioDias: null, ausenteHoy: false, ausenciaDesde: null, ausenciaHasta: null },
  { idUsu: 12, nombre: 'Persona B', nombreUsuario: 'usuario-b', roles: ['LOGISTICA'], activo: false, idTec: null, esGlass: null, esEstadistica: null, papelEstadistica: null, horarioDesde: null, horarioDias: null, ausenteHoy: false, ausenciaDesde: null, ausenciaHasta: null },
]

/** Calco de RegisterController.registrar (:255-285) y validarNombresEnVivo (:67-81), con roles (1.4.0). */
describe('validación del alta de usuarios', () => {
  it('textos y roles de la pantalla: Técnico y Logística (sin Admin ni atajo)', () => {
    expect(MSG_CAMPOS).toBe('Todos los campos son obligatorios.')
    expect(MSG_NOMBRE_DUPLICADO).toBe('Ya existe una persona con ese nombre.')
    expect(MSG_USUARIO_DUPLICADO).toBe('Ese nombre de usuario ya existe.')
    expect(MSG_SIN_ROLES).toBe('Elige al menos un rol.')
    expect(ROLES_PANTALLA).toEqual(['TECNICO', 'LOGISTICA', 'RENDIMIENTO'])
    expect(rolesDePantalla(['LOGISTICA', 'ADMIN', 'TECNICO'])).toEqual(['TECNICO', 'LOGISTICA'])
  })
  it('exige los dos nombres y al menos un rol', () => {
    expect(validarAlta({ nombre: '', nombreUsuario: 'u', roles: ['TECNICO'] })).toBe(MSG_CAMPOS)
    expect(validarAlta({ nombre: 'n', nombreUsuario: '  ', roles: ['TECNICO'] })).toBe(MSG_CAMPOS)
    expect(validarAlta({ nombre: 'n', nombreUsuario: 'u', roles: [] })).toBe(MSG_SIN_ROLES)
    expect(validarAlta({ nombre: 'n', nombreUsuario: 'u', roles: ['LOGISTICA'] })).toBeNull()
  })
  it('el cuerpo lleva los nombres recortados y los roles en su orden', () => {
    expect(cuerpoAlta({ nombre: ' n ', nombreUsuario: ' u ', roles: ['LOGISTICA', 'TECNICO'] })).toEqual({ nombre: 'n', nombreUsuario: 'u', roles: ['TECNICO', 'LOGISTICA'] })
  })
  it('duplicadosEnVivo: sin mayúsculas y con trim a los dos lados, cada campo contra su columna; vacío o admin → null', () => {
    expect(duplicadosEnVivo(lista, '', '')).toEqual({ nombre: null, usuario: null })
    expect(duplicadosEnVivo(lista, '   ', '  ')).toEqual({ nombre: null, usuario: null })
    expect(duplicadosEnVivo(lista, ' PERSONA A ', '')).toEqual({ nombre: MSG_NOMBRE_DUPLICADO, usuario: null })
    expect(duplicadosEnVivo(lista, '', 'Usuario-B')).toEqual({ nombre: null, usuario: MSG_USUARIO_DUPLICADO })
    // Un nombre de usuario igual a un nombre no cuenta: cada campo se compara con su propia columna.
    expect(duplicadosEnVivo(lista, 'usuario-a', 'Persona A')).toEqual({ nombre: null, usuario: null })
    // La lista no trae a los administradores: "admin" pasa en vivo y lo frena el 409 del servidor (calco).
    expect(duplicadosEnVivo(lista, '', 'admin')).toEqual({ nombre: null, usuario: null })
  })
})

describe('Rendimiento y Técnico no van juntos (spec 2026-12-17 §9.1)', () => {
  it('con Técnico marcado, Rendimiento no se puede marcar, y al revés', () => {
    expect(motivoIncompatible('RENDIMIENTO', ['TECNICO'])).toBe(MSG_RENDIMIENTO_CON_TECNICO)
    expect(motivoIncompatible('TECNICO', ['RENDIMIENTO'])).toBe(MSG_TECNICO_CON_RENDIMIENTO)
    expect(motivoIncompatible('LOGISTICA', ['TECNICO', 'RENDIMIENTO'])).toBeNull()
    expect(motivoIncompatible('RENDIMIENTO', ['LOGISTICA'])).toBeNull()
  })
  it('la pantalla ordena los tres roles', () => {
    expect(rolesDePantalla(['RENDIMIENTO', 'LOGISTICA', 'ADMIN'])).toEqual(['LOGISTICA', 'RENDIMIENTO'])
  })
})
