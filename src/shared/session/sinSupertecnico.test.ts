import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/** 1.3.0: SUPERTECNICO ya no es un rol. Solo puede aparecer como texto en la traducción de las sesiones de la 1.2.1
 *  (roles.ts); las pruebas y sus datos (src/test) lo siguen usando para comprobar que nada cambia para los de antes. */
function ficheros(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const ruta = join(dir, n)
    return statSync(ruta).isDirectory() ? ficheros(ruta) : [ruta]
  })
}

describe('sin el rol SUPERTECNICO en el código de la web', () => {
  it('ningún fichero lo compara como texto', () => {
    const malos = ficheros('src')
      .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith('.d.ts'))
      .map((f) => f.replaceAll('\\', '/'))
      .filter((f) => !f.includes('src/test/') && !f.endsWith('shared/session/roles.ts'))
      // La pantalla de Técnicos (alta con «técnico / supertécnico») se sustituye por Gestión › Usuarios: al quitarla,
      // quitar también esta excepción.
      .filter((f) => !f.includes('modules/gestion/tecnicos/'))
      .filter((f) => /['"]SUPERTECNICO['"]/.test(readFileSync(f, 'utf-8')))
    expect(malos).toEqual([])
  })
})
