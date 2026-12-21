import { useEffect, useState } from 'react'
import { Loader2, AlertCircle } from 'lucide-react'
import { fetchPreviewBlob } from '../api'

interface PdfRendererProps {
  streamUrl: string
  fileName: string
  needConvert?: boolean
}

export default function PdfRenderer({
  streamUrl,
  fileName,
  needConvert = false,
}: PdfRendererProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl: string | null = null

    setLoading(true)
    setError(null)
    setBlobUrl(null)

    fetchPreviewBlob(streamUrl, controller.signal)
      .then((blob) => {
        const pdfBlob =
          blob.type === 'application/pdf'
            ? blob
            : new Blob([blob], { type: 'application/pdf' })
        objectUrl = URL.createObjectURL(pdfBlob)
        setBlobUrl(objectUrl)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'PDF 文档加载失败')
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => {
      controller.abort()
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [streamUrl])

  if (loading) {
    return (
      <div className='text-muted-foreground flex h-full w-full flex-col items-center justify-center gap-3'>
        <Loader2 className='text-primary h-8 w-8 animate-spin' />
        <p className='text-sm'>
          {needConvert
            ? '正在进行高清 Office 文档转换，首次打开可能需要几秒...'
            : '正在加载 PDF 文档...'}
        </p>
      </div>
    )
  }

  if (error || !blobUrl) {
    return (
      <div className='text-muted-foreground flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center'>
        <AlertCircle className='text-destructive h-8 w-8' />
        <p className='text-foreground text-sm font-medium'>文档预览失败</p>
        <p className='max-w-md text-xs'>{error || '无法读取 PDF 数据流'}</p>
      </div>
    )
  }

  return (
    <div className='h-full w-full p-2 md:p-4'>
      <iframe
        src={blobUrl}
        title={fileName}
        className='border-border/60 h-full w-full rounded-xl border bg-white shadow-lg'
      />
    </div>
  )
}
