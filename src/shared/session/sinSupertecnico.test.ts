import { describe, expect, it } from 'vitest'

/** 1.3.0: SUPERTECNICO ya no es un rol. Solo puede aparecer como texto en la traducción de las sesiones de la 1.2.1
 *  (roles.ts); las pruebas y sus datos (src/test) lo siguen usando para comprobar que nada cambia para los de antes. */
const fuentes = import.meta.glob(
  ['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}', '!/src/**/*.d.ts', '!/src/test/**', '!/src/shared/session/roles.ts',
    // La pantalla de Técnicos (alta con «técnico / supertécnico») se sustituye por Gestión › Usuarios: al quitarla,
    // quitar también esta excepción.
    '!/src/modules/gestion/tecnicos/**'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>

describe('sin el rol SUPERTECNICO en el código de la web', () => {
  it('se revisan los ficheros de la web', () => {
    expect(Object.keys(fuentes).length).toBeGreaterThan(100)
  })

  it('ningún fichero lo compara como texto', () => {
    const malos = Object.entries(fuentes).filter(([, texto]) => /['"]SUPERTECNICO['"]/.test(texto)).map(([f]) => f)
    expect(malos).toEqual([])
  })
})
