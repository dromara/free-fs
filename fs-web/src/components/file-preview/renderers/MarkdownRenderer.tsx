import { useEffect, useState } from 'react'
import { Check, Code2, Copy, Eye, Loader2 } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Button } from '@/components/ui/button'
import { fetchPreviewText } from '../api'

interface MarkdownRendererProps {
  streamUrl: string
}

export default function MarkdownRenderer({ streamUrl }: MarkdownRendererProps) {
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showSource, setShowSource] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    fetchPreviewText(streamUrl, controller.signal)
      .then((text) => setContent(text))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'Markdown 加载失败')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [streamUrl])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // ignore clipboard errors
    }
  }

  if (loading) {
    return (
      <div className='text-muted-foreground flex h-full w-full items-center justify-center gap-2'>
        <Loader2 className='text-primary h-6 w-6 animate-spin' />
        <span className='text-sm'>正在加载 Markdown...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className='text-destructive flex h-full w-full items-center justify-center text-sm'>
        {error}
      </div>
    )
  }

  return (
    <div className='flex h-full w-full flex-col p-3 md:p-6'>
      <div className='bg-card border-border/70 mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col overflow-hidden rounded-xl border shadow-lg'>
        <div className='border-border/60 bg-muted/40 flex items-center justify-between border-b px-4 py-2'>
          <span className='text-muted-foreground text-xs font-medium'>
            Markdown
          </span>
          <div className='flex items-center gap-1'>
            <Button
              variant={showSource ? 'secondary' : 'ghost'}
              size='sm'
              className='h-7 gap-1.5 text-xs'
              onClick={() => setShowSource((v) => !v)}
            >
              {showSource ? (
                <>
                  <Eye className='h-3.5 w-3.5' />
                  渲染视图
                </>
              ) : (
                <>
                  <Code2 className='h-3.5 w-3.5' />
                  源码
                </>
              )}
            </Button>
            <Button
              variant='ghost'
              size='sm'
              className='h-7 gap-1.5 text-xs'
              onClick={handleCopy}
            >
              {copied ? (
                <>
                  <Check className='h-3.5 w-3.5 text-success' />
                  已复制
                </>
              ) : (
                <>
                  <Copy className='h-3.5 w-3.5' />
                  复制
                </>
              )}
            </Button>
          </div>
        </div>

        <div className='min-h-0 flex-1 overflow-auto p-6 md:p-8'>
          {showSource ? (
            <pre className='font-mono text-compact leading-6 whitespace-pre-wrap break-words'>
              {content}
            </pre>
          ) : (
            <article className='text-foreground space-y-4 text-sm leading-7 [&_a]:text-primary [&_a]:underline [&_blockquote]:border-border [&_blockquote]:text-muted-foreground [&_blockquote]:border-l-4 [&_blockquote]:pl-4 [&_code]:bg-muted [&_code]:rounded [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:border-border [&_h2]:border-b [&_h2]:pb-1.5 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:text-base [&_h3]:font-semibold [&_hr]:border-border [&_img]:max-w-full [&_img]:rounded-lg [&_li]:ml-5 [&_ol]:list-decimal [&_pre]:bg-muted [&_pre]:overflow-auto [&_pre]:rounded-lg [&_pre]:p-4 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:w-full [&_table]:border-collapse [&_td]:border-border [&_td]:border [&_td]:px-3 [&_td]:py-1.5 [&_th]:border-border [&_th]:bg-muted/60 [&_th]:border [&_th]:px-3 [&_th]:py-1.5 [&_th]:text-left [&_ul]:list-disc'>
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {content}
              </ReactMarkdown>
            </article>
          )}
        </div>
      </div>
    </div>
  )
}
