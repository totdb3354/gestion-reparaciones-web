import { memo, useId, type CSSProperties } from 'react'

type Vars = CSSProperties & Record<`--${string}`, string>
type Tinta = 'o' | 'm' | 'n' | 'corona'

/** Siluetas de las piezas, en un lienzo de 100×130 con la base abajo. */
const SILUETAS = {
  cuerpo: 'M50 34C62 50 91 62 92 90C93 113 74 126 50 126C26 126 7 113 8 90C9 66 38 54 50 34Z',
  centro: 'M53 1C54 24 78 38 80 66C82 88 68 100 50 100C31 100 22 86 25 64C28 43 50 30 53 1Z',
  izq: 'M16 42C17 60 34 70 38 90C40 108 10 112 8 90C7 74 15 60 16 42Z',
  der: 'M87 50C86 66 72 74 66 91C63 108 92 110 92 90C93 77 88 65 87 50Z',
  lengua: 'M52 26C56 50 74 64 74 88C74 108 63 118 50 118C37 118 26 108 27 90C28 68 46 54 52 26Z',
  medio: 'M50 56C58 69 79 77 80 97C81 113 66 122 50 122C34 122 20 113 21 97C22 79 43 70 50 56Z',
  medioAlta: 'M55 32C54 50 70 61 71 80C71 94 61 101 50 101C38 101 31 92 33 78C36 60 54 52 55 32Z',
  nucleo: 'M51 68C54 81 67 87 68 101C69 113 61 120 50 120C39 120 32 113 33 101C34 88 49 82 51 68Z',
  corona: 'M52-15C55 14 86 26 90 56C95 53 98 48 99 42C105 60 108 76 105 94C101 118 78 129 50 129C22 129-1 118-5 94C-8 76 3 62 5 40C8 50 12 57 17 60C20 34 48 18 52-15Z',
}
type Forma = keyof typeof SILUETAS

function Degradado({ id, y1, y2, desde, hasta }: { id: string; y1: number; y2: number; desde: string; hasta: string }) {
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="50" x2="50" y1={y1} y2={y2}>
      <stop offset=".12" className={desde} />
      <stop offset=".92" className={hasta} />
    </linearGradient>
  )
}

function Degradados({ id }: { id: string }) {
  return (
    <svg className="fuego-pz">
      <defs>
        <Degradado id={`${id}o`} y1={126} y2={6} desde="fuego-s-l1" hasta="fuego-s-l2" />
        <Degradado id={`${id}m`} y1={122} y2={40} desde="fuego-s-m1" hasta="fuego-s-m2" />
        <Degradado id={`${id}n`} y1={120} y2={70} desde="fuego-s-n1" hasta="fuego-s-n2" />
      </defs>
    </svg>
  )
}

function Pieza({ id, forma, tinta, clase = '', style }: { id: string; forma: Forma; tinta: Tinta; clase?: string; style?: Vars }) {
  return (
    <svg className={`fuego-pz ${clase}`} viewBox="0 0 100 130" style={style}>
      <path d={SILUETAS[forma]} {...(tinta === 'corona' ? { className: 'fuego-tinta-corona' } : { fill: `url(#${id}${tinta})` })} />
    </svg>
  )
}

/** Lengua fija que se cimbrea. El estirón va en el <span> y el vaivén en su <svg>: juntos en un mismo elemento, el navegador los
 *  pasa al hilo principal y gasta cien veces más. */
function Fija({ id, forma, tinta, a, b, vaiven, estiron, d = 0, origen = '50% 95%', clase = '' }: {
  id: string; forma: Forma; tinta: Tinta; a: number; b: number; vaiven: number; estiron: number; d?: number; origen?: string; clase?: string
}) {
  const style: Vars = { '--fuego-a': `${a}s`, '--fuego-b': `${b}s`, '--fuego-k': `${vaiven}`, '--fuego-e': `${estiron}`, '--fuego-d': `${d}s`, '--fuego-o': origen }
  return (
    <span className={`fuego-pz fuego-fija ${clase}`} style={style}>
      <Pieza id={id} forma={forma} tinta={tinta} clase="fuego-mece" />
    </span>
  )
}

/** Lengua que nace en la base, sube, se afila y se deshace. */
function Sube({ id, tinta, a, x, giro, d, clase = '' }: { id: string; tinta: Tinta; a: number; x: number; giro: number; d: number; clase?: string }) {
  return <Pieza id={id} forma="lengua" tinta={tinta} clase={`fuego-sube ${clase}`} style={{ '--fuego-a': `${a}s`, '--fuego-x': `${x}%`, '--fuego-g': `${giro}deg`, '--fuego-d': `${d}s` }} />
}

function Brasa({ x, t, a, dx, d, clase = '' }: { x: number; t: number; a: number; dx: number; d: number; clase?: string }) {
  const style: Vars = { '--fuego-bx': `${x}%`, '--fuego-t': `${t}px`, '--fuego-a': `${a}s`, '--fuego-x': `${dx}px`, '--fuego-d': `${d}s` }
  return <i className={`fuego-brasa ${clase}`} style={style} />
}

function Destello({ x, y, q, a, d }: { x: number; y: number; q: number; a: number; d: number }) {
  const r = q * 0.14
  return (
    <svg className="fuego-pz fuego-destello" viewBox="0 0 100 130" style={{ '--fuego-a': `${a}s`, '--fuego-d': `${d}s`, '--fuego-o': `${x}% ${y / 1.3}%` } as Vars}>
      <path d={`M${x} ${y - q}Q${x + r} ${y - r} ${x + q} ${y}Q${x + r} ${y + r} ${x} ${y + q}Q${x - r} ${y + r} ${x - q} ${y}Q${x - r} ${y - r} ${x} ${y - q}Z`} />
    </svg>
  )
}

/** Id propio para los degradados: con varias llamas en la página, cada una usa los suyos. */
const useIdFuego = () => `fuego-${useId().replace(/[^\w-]/g, '')}`

/** Las piezas de la llama. Cada una es su propia capa, para que el navegador las mueva sin repintar; las duraciones son todas
 *  distintas a propósito, y así el conjunto no se repite a la vista. `fuego-n3` y `fuego-n4` salen desde ese nivel. */
export const PiezasLlama = memo(function PiezasLlama() {
  const id = useIdFuego()
  return (
    <>
      <span className="fuego-aura" />
      <Degradados id={id} />
      <Fija id={id} forma="corona" tinta="corona" a={2.1} b={1.47} vaiven={8} estiron={0.1} d={-0.6} origen="50% 97%" clase="fuego-corona" />
      <Destello x={-4} y={34} q={7} a={2.3} d={0} />
      <Destello x={104} y={24} q={9} a={2.9} d={-0.7} />
      <Destello x={97} y={-8} q={6} a={2.6} d={-1.6} />
      <Sube id={id} tinta="o" a={1.31} x={-15} giro={-14} d={0} />
      <Sube id={id} tinta="o" a={1.63} x={14} giro={15} d={-0.55} />
      <Sube id={id} tinta="o" a={1.13} x={3} giro={-10} d={-0.8} clase="fuego-n3" />
      <Sube id={id} tinta="o" a={1.47} x={-6} giro={13} d={-1.15} clase="fuego-n4" />
      <Fija id={id} forma="izq" tinta="o" a={1.57} b={0.93} vaiven={15} estiron={0.24} d={-0.3} origen="22% 78%" />
      <Fija id={id} forma="der" tinta="o" a={1.39} b={1.07} vaiven={14} estiron={0.26} d={-0.7} origen="78% 78%" />
      <Fija id={id} forma="cuerpo" tinta="o" a={2.3} b={1.29} vaiven={4} estiron={0.06} />
      <Fija id={id} forma="centro" tinta="o" a={1.87} b={1.17} vaiven={13} estiron={0.16} d={-0.4} origen="50% 77%" />
      <Sube id={id} tinta="m" a={1.09} x={8} giro={12} d={-0.2} />
      <Sube id={id} tinta="m" a={1.37} x={-9} giro={-12} d={-0.9} clase="fuego-n4" />
      <Fija id={id} forma="medioAlta" tinta="m" a={1.43} b={0.91} vaiven={12} estiron={0.2} d={-0.6} origen="50% 78%" />
      <Fija id={id} forma="medio" tinta="m" a={1.77} b={1.21} vaiven={5} estiron={0.08} />
      <Fija id={id} forma="nucleo" tinta="n" a={1.23} b={0.83} vaiven={8} estiron={0.15} />
      <Brasa x={30} t={4} a={1.9} dx={-13} d={0} />
      <Brasa x={64} t={3} a={1.53} dx={12} d={-0.7} />
      <Brasa x={48} t={3.5} a={2.17} dx={8} d={-1.4} clase="fuego-n3" />
    </>
  )
})

/** El mismo fuego en pequeño, para la racha. */
export const PiezasMini = memo(function PiezasMini() {
  const id = useIdFuego()
  return (
    <>
      <Degradados id={id} />
      <Sube id={id} tinta="o" a={1.27} x={-9} giro={-10} d={-0.3} />
      <Sube id={id} tinta="o" a={1.61} x={10} giro={12} d={-1} />
      <Pieza id={id} forma="cuerpo" tinta="o" />
      <Fija id={id} forma="centro" tinta="o" a={1.73} b={1.09} vaiven={12} estiron={0.17} d={-0.5} origen="50% 76%" />
      <Fija id={id} forma="medioAlta" tinta="m" a={1.37} b={0.97} vaiven={11} estiron={0.18} d={-0.8} origen="50% 78%" />
      <Pieza id={id} forma="medio" tinta="m" />
      <Fija id={id} forma="nucleo" tinta="n" a={1.21} b={0.89} vaiven={7} estiron={0.14} />
      <Brasa x={56} t={2} a={1.7} dx={5} d={-0.6} />
    </>
  )
})
