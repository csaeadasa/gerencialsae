// Marca Adasa — gota estilizada (3 traços azuis + ponto verde). Cores via tokens --adasa-* (claro/escuro).
import { cn } from '../../lib/cn'

type Tone = 'brand' | 'white'

interface MarkProps {
  /** Altura/largura em px (símbolo quadrado). */
  size?: number
  tone?: Tone
  /** Desenha os traços ao montar (telas de carregamento). */
  animated?: boolean
  className?: string
  title?: string
}

const PATHS = {
  outer: 'M24 3.5C19.5 9 9 19.5 9 29a15 15 0 0 0 27.29 8.6',
  right: 'M27.5 8C32 13.5 39 21.5 39 29.5',
  inner: 'M22.5 13C19 17.5 15 23 15 29a9 9 0 0 0 13.5 7.79',
}

export function AdasaMark({ size = 32, tone = 'brand', animated, className, title = 'Adasa' }: MarkProps) {
  const white = tone === 'white'
  const stroke = (v: string, op = 1) => (white ? `rgb(255 255 255 / ${op})` : `rgb(var(--adasa-${v}))`)
  const draw = animated ? 'animate-draw' : undefined
  // var() não funciona em atributos de apresentação SVG → cores via style
  const styleFor = (color: string, delay: number) =>
    animated
      ? { stroke: color, strokeDasharray: 1, strokeDashoffset: 1, animationDelay: `${delay}ms` }
      : { stroke: color }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      role="img"
      aria-label={title}
      className={cn('shrink-0', className)}
    >
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d={PATHS.outer} strokeWidth={4} pathLength={1} className={draw} style={styleFor(stroke('sky'), 0)} />
        <path
          d={PATHS.right}
          strokeWidth={4}
          pathLength={1}
          className={draw}
          style={styleFor(stroke('deep', 0.85), 180)}
        />
        <path
          d={PATHS.inner}
          strokeWidth={3.5}
          pathLength={1}
          className={draw}
          style={styleFor(stroke('light', 0.7), 320)}
        />
      </g>
      <circle
        cx={24.5}
        cy={29}
        r={3.6}
        className={animated ? 'origin-center animate-pop [transform-box:fill-box]' : undefined}
        style={{ fill: white ? '#fff' : 'rgb(var(--adasa-green))', animationDelay: animated ? '700ms' : undefined }}
      />
    </svg>
  )
}

interface LogoProps {
  /** Altura do símbolo em px; o texto acompanha. */
  size?: number
  tone?: Tone
  /** Mostra a descrição oficial abaixo do nome. */
  showTagline?: boolean
  className?: string
}

/** Símbolo + "Adasa" (+ descrição opcional). */
export function AdasaLogo({ size = 36, tone = 'brand', showTagline, className }: LogoProps) {
  const white = tone === 'white'
  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      <AdasaMark size={size} tone={tone} />
      <div className="min-w-0 leading-none">
        <div
          className={cn('font-semibold tracking-tight', white ? 'text-white' : 'text-[rgb(var(--adasa-text))]')}
          style={{ fontSize: Math.round(size * 0.62) }}
        >
          Adasa
        </div>
        {showTagline && (
          <div
            className={cn('mt-1 max-w-[15rem] leading-tight', white ? 'text-white/75' : 'text-muted')}
            style={{ fontSize: Math.max(9, Math.round(size * 0.24)) }}
          >
            Agência Reguladora de Águas, Energia e Saneamento Básico do Distrito Federal
          </div>
        )}
      </div>
    </div>
  )
}
