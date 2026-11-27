import { useCallback, useRef, useState, type ReactNode } from 'react'
import { CircleHelp, TriangleAlert } from 'lucide-react'
import { cn } from '../../lib/cn'
import { Button } from './Button'
import { ConfirmCtx, type ConfirmFn, type ConfirmOptions } from './context'
import { Modal } from './Modal'

/** Provider do diálogo de confirmação (`useConfirm`). */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null)
  const [open, setOpen] = useState(false)
  const resolver = useRef<((v: boolean) => void) | null>(null)

  const confirm = useCallback<ConfirmFn>((o) => {
    resolver.current?.(false)
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
      setOpts(o)
      setOpen(true)
    })
  }, [])

  const settle = (v: boolean) => {
    resolver.current?.(v)
    resolver.current = null
    setOpen(false)
  }

  const danger = (opts?.tone ?? 'danger') === 'danger'
  const Icon = danger ? TriangleAlert : CircleHelp

  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <Modal
        open={open}
        onClose={() => settle(false)}
        size="sm"
        title={opts?.title ?? ''}
        description={opts?.description}
        icon={Icon}
        iconTone={danger ? 'danger' : 'primary'}
        bodyClassName="hidden"
        footer={
          <div className={cn('flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row')}>
            <Button variant="outline" onClick={() => settle(false)} data-autofocus={danger ? true : undefined}>
              {opts?.cancelLabel ?? 'Cancelar'}
            </Button>
            <Button
              variant={danger ? 'danger' : 'primary'}
              onClick={() => settle(true)}
              data-autofocus={danger ? undefined : true}
            >
              {opts?.confirmLabel ?? (danger ? 'Excluir' : 'Confirmar')}
            </Button>
          </div>
        }
      />
    </ConfirmCtx.Provider>
  )
}
