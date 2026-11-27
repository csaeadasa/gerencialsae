import { Skeleton } from '../ui/Loading'

/** Esqueleto exibido enquanto a página (lazy) carrega. */
export function PageSkeleton() {
  return (
    <div className="animate-fade-in space-y-6" aria-busy="true" aria-label="Carregando página">
      <div className="flex items-center gap-4">
        <Skeleton className="hidden h-12 w-12 rounded-2xl sm:block" />
        <div className="space-y-2.5">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-80 max-w-[70vw]" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[118px] rounded-2xl" style={{ animationDelay: `${i * 90}ms` }} />
        ))}
      </div>
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  )
}
