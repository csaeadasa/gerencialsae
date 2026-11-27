// Contextos e hooks de feedback global (toasts e confirmação) — providers em Toast.tsx / Confirm.tsx.
import { createContext, useContext, type ReactNode } from 'react'

export interface ToastOptions {
  description?: ReactNode
  /** ms até sumir (padrão 4s; erros 7s). 0 = não some sozinho. */
  duration?: number
  action?: { label: string; onClick: () => void }
}

export interface ToastApi {
  success: (msg: ReactNode, opts?: ToastOptions) => number
  error: (msg: ReactNode, opts?: ToastOptions) => number
  info: (msg: ReactNode, opts?: ToastOptions) => number
  dismiss: (id: number) => void
}

export interface ConfirmOptions {
  title: ReactNode
  description?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'primary'
}

export type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>

export const ToastCtx = createContext<ToastApi | null>(null)
export const ConfirmCtx = createContext<ConfirmFn | null>(null)

/** `const toast = useToast(); toast.success('Salvo com sucesso')` */
export function useToast(): ToastApi {
  const ctx = useContext(ToastCtx)
  if (!ctx) throw new Error('useToast deve ser usado dentro de <ToastProvider>')
  return ctx
}

/** `const confirm = useConfirm(); if (await confirm({ title: 'Excluir?' })) …` */
export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmCtx)
  if (!ctx) throw new Error('useConfirm deve ser usado dentro de <ConfirmProvider>')
  return ctx
}
