/** Una fecha sin hora (LocalDate, «2026-06-02»): se reordena, no se pasa por la zona horaria. */
export function dia(d: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d ?? '')
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}
