import { File as FileIcon, FileImage, FileSpreadsheet, FileText, type LucideIcon } from 'lucide-react'
import { api, type Documento } from '../../lib/api'
import type { Tone } from '../ui'

export type TipoDocumento = 'pdf' | 'planilha' | 'imagem' | 'outro'

export function tipoDocumento(d: Pick<Documento, 'extensao' | 'mime_type'>): TipoDocumento {
  if (d.extensao === 'pdf') return 'pdf'
  if (/^xlsx?$|^csv$|^ods$/.test(d.extensao)) return 'planilha'
  if (d.mime_type.startsWith('image/')) return 'imagem'
  return 'outro'
}

export const TIPO_INFO: Record<TipoDocumento, { label: string; icon: LucideIcon; tone: Tone }> = {
  pdf: { label: 'PDF', icon: FileText, tone: 'danger' },
  planilha: { label: 'Planilha', icon: FileSpreadsheet, tone: 'success' },
  imagem: { label: 'Imagem', icon: FileImage, tone: 'accent' },
  outro: { label: 'Arquivo', icon: FileIcon, tone: 'neutral' },
}

/** "Pagina01" → "Página 1". */
export const nomePasta = (p: string) => p.replace(/^pagina\s*0*(\d+)$/i, 'Página $1')

/**
 * Baixa o conteúdo (em partes) e abre numa aba (PDF/imagem) ou salva o arquivo.
 * A aba é aberta antes do download para não ser barrada pelo bloqueador de pop-ups.
 */
export async function abrirDocumento(
  doc: Pick<Documento, 'id' | 'nome' | 'mime_type'>,
  modo: 'abrir' | 'baixar',
  onProgress?: (feitas: number, total: number) => void,
) {
  const visualizavel = /^(application\/pdf|image\/)/.test(doc.mime_type)
  const janela = modo === 'abrir' && visualizavel ? window.open('', '_blank') : null
  try {
    const blob = await api.baixarDocumento(doc.id, onProgress)
    const url = URL.createObjectURL(blob)
    if (janela) {
      janela.location.href = url
    } else {
      const a = document.createElement('a')
      a.href = url
      a.download = doc.nome
      document.body.appendChild(a)
      a.click()
      a.remove()
    }
    setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000)
  } catch (e) {
    janela?.close()
    throw e
  }
}
