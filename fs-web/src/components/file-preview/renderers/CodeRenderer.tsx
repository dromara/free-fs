import { useEffect, useState } from 'react'
import { Check, Copy, Loader2, WrapText } from 'lucide-react'
import { useTheme } from 'next-themes'
import { codeToHtml } from 'shiki'
import { Button } from '@/components/ui/button'
import { fetchPreviewText } from '../api'

interface CodeRendererProps {
  streamUrl: string
  extension?: string
}

const EXT_TO_SHIKI_LANG: Record<string, string> = {
  js: 'javascript',
  jsx: 'jsx',
  ts: 'typescript',
  tsx: 'tsx',
  py: 'python',
  java: 'java',
  go: 'go',
  rs: 'rust',
  rb: 'ruby',
  php: 'php',
  c: 'c',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  h: 'c',
  hpp: 'cpp',
  cs: 'csharp',
  kt: 'kotlin',
  swift: 'swift',
  scala: 'scala',
  html: 'html',
  css: 'css',
  scss: 'scss',
  sass: 'sass',
  less: 'less',
  vue: 'vue',
  json: 'json',
  xml: 'xml',
  yaml: 'yaml',
  yml: 'yaml',
  toml: 'toml',
  sql: 'sql',
  sh: 'bash',
  bash: 'bash',
  bat: 'bat',
  ps1: 'powershell',
  ini: 'ini',
  properties: 'properties',
  conf: 'ini',
  md: 'markdown',
  markdown: 'markdown',
}

export default function CodeRenderer({
  streamUrl,
  extension = '',
}: CodeRendererProps) {
  const { resolvedTheme } = useTheme()
  const [rawCode, setRawCode] = useState('')
  const [html, setHtml] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [wordWrap, setWordWrap] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)

    fetchPreviewText(streamUrl, controller.signal)
      .then((text) => setRawCode(text))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : '代码文件加载失败')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [streamUrl])

  useEffect(() => {
    if (!rawCode) {
      setHtml(null)
      return
    }
    let cancelled = false
    const lang = EXT_TO_SHIKI_LANG[extension.toLowerCase()] || 'text'
    const theme = resolvedTheme === 'dark' ? 'github-dark' : 'github-light'

    codeToHtml(rawCode, { lang, theme })
      .then((rendered) => {
        if (!cancelled) setHtml(rendered)
      })
      .catch(() => {
        if (!cancelled) setHtml(null)
      })

    return () => {
      cancelled = true
    }
  }, [rawCode, extension, resolvedTheme])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawCode)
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
        <span className='text-sm'>正在加载文本内容...</span>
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
      <div className='bg-card border-border/70 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border shadow-lg'>
        <div className='border-border/60 bg-muted/40 flex items-center justify-between border-b px-4 py-2'>
          <span className='text-muted-foreground font-mono text-xs uppercase'>
            {extension || 'text'} · {rawCode.split('\n').length} lines
          </span>
          <div className='flex items-center gap-1'>
            <Button
              variant={wordWrap ? 'secondary' : 'ghost'}
              size='sm'
              className='h-7 gap-1.5 text-xs'
              onClick={() => setWordWrap((w) => !w)}
            >
              <WrapText className='h-3.5 w-3.5' />
              自动换行
            </Button>
            <Button
              variant='ghost'
              size='sm'
              className='h-7 gap-1.5 text-xs'
              onClick={handleCopy}
            >
              {copied ? (
                <>
                  <Check className='h-3.5 w-3.5 text-emerald-500' />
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

        <div
          className={`min-h-0 flex-1 overflow-auto p-4 font-mono text-[13px] leading-6 ${
            wordWrap ? '[&_pre]:whitespace-pre-wrap [&_pre]:break-words' : ''
          }`}
        >
          {html ? (
            <div
              className='[&_.shiki]:!bg-transparent [&_.shiki]:p-0'
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <pre className={wordWrap ? 'whitespace-pre-wrap break-words' : ''}>
              <code>{rawCode}</code>
            </pre>
          )}
        </div>
      </div>
    </div>
  )
}
