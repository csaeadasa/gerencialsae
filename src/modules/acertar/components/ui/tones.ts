import { CircleCheck, CircleDashed, CircleX, Clock, type LucideIcon } from 'lucide-react'

// Mapas de classes por tom (strings literais para o Tailwind gerar as classes).

export type Tone = 'primary' | 'accent' | 'success' | 'warning' | 'danger' | 'info' | 'neutral'

/** Fundo suave + texto legível + anel (badges, pills, ícones). */
export const TONE_SOFT: Record<Tone, string> = {
  primary: 'bg-primary/10 text-primary-ink ring-primary/20',
  accent: 'bg-accent/10 text-accent-ink ring-accent/25',
  success: 'bg-success/10 text-success-ink ring-success/25',
  warning: 'bg-warning/15 text-warning-ink ring-warning/30',
  danger: 'bg-danger/10 text-danger-ink ring-danger/25',
  info: 'bg-info/10 text-info-ink ring-info/20',
  neutral: 'bg-surface-2 text-muted ring-border',
}

/** Preenchimento sólido (barras, pontos). */
export const TONE_SOLID: Record<Tone, string> = {
  primary: 'bg-primary',
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
  neutral: 'bg-subtle',
}

/** Texto no tom (legível sobre surface). */
export const TONE_TEXT: Record<Tone, string> = {
  primary: 'text-primary-ink',
  accent: 'text-accent-ink',
  success: 'text-success-ink',
  warning: 'text-warning-ink',
  danger: 'text-danger-ink',
  info: 'text-info-ink',
  neutral: 'text-muted',
}

/** Traço SVG no tom. */
export const TONE_STROKE: Record<Tone, string> = {
  primary: 'stroke-primary',
  accent: 'stroke-accent',
  success: 'stroke-success',
  warning: 'stroke-warning',
  danger: 'stroke-danger',
  info: 'stroke-info',
  neutral: 'stroke-subtle',
}

/** Brilho decorativo (canto de cards). */
export const TONE_GLOW: Record<Tone, string> = {
  primary: 'bg-primary/15',
  accent: 'bg-accent/15',
  success: 'bg-success/15',
  warning: 'bg-warning/20',
  danger: 'bg-danger/15',
  info: 'bg-info/15',
  neutral: 'bg-subtle/10',
}

/** Metadados visuais dos status de entrega (ícone + tom). */
export const STATUS_META: Record<string, { tone: Tone; icon: LucideIcon }> = {
  'Dados entregues': { tone: 'success', icon: CircleCheck },
  Pendente: { tone: 'warning', icon: Clock },
  'Não entregue': { tone: 'danger', icon: CircleX },
  'Não se aplica': { tone: 'neutral', icon: CircleDashed },
}

/** Tom automático por faixa de progresso (0-100). */
export function progressTone(v: number): Tone {
  if (v >= 80) return 'success'
  if (v >= 40) return 'primary'
  return 'warning'
}
