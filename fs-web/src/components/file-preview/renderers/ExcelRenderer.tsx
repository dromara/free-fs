import { useEffect, useMemo, useState } from 'react'
import { Loader2, Search, X } from 'lucide-react'
import * as XLSX from 'xlsx'
import { Input } from '@/components/ui/input'
import { fetchPreviewArrayBuffer } from '../api'

interface ExcelRendererProps {
  streamUrl: string
}

interface ParsedSheet {
  name: string
  rows: string[][]
}

const MAX_PREVIEW_ROWS = 500

export default function ExcelRenderer({ streamUrl }: ExcelRendererProps) {
  const [sheets, setSheets] = useState<ParsedSheet[]>([])
  const [activeSheet, setActiveSheet] = useState(0)
  const [keyword, setKeyword] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    fetchPreviewArrayBuffer(streamUrl, controller.signal)
      .then((buffer) => {
        const workbook = XLSX.read(buffer, { type: 'array' })
        const parsed: ParsedSheet[] = workbook.SheetNames.map((name) => {
          const sheet = workbook.Sheets[name]
          const raw = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
            header: 1,
            defval: '',
          })
          const rows = raw
            .slice(0, MAX_PREVIEW_ROWS)
            .map((row) =>
              (Array.isArray(row) ? row : []).map((cell) =>
                cell == null ? '' : String(cell)
              )
            )
          return { name, rows }
        })
        setSheets(parsed)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : '表格解析失败')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [streamUrl])

  const currentSheet = sheets[activeSheet]

  const filteredRows = useMemo(() => {
    if (!currentSheet) return []
    const q = keyword.trim().toLowerCase()
    if (!q) return currentSheet.rows
    const [header, ...body] = currentSheet.rows
    if (!header) return []
    const matched = body.filter((row) =>
      row.some((cell) => cell.toLowerCase().includes(q))
    )
    return [header, ...matched]
  }, [currentSheet, keyword])

  if (loading) {
    return (
      <div className='text-muted-foreground flex h-full w-full items-center justify-center gap-2'>
        <Loader2 className='text-primary h-6 w-6 animate-spin' />
        <span className='text-sm'>正在解析电子表格...</span>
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

  const colCount = Math.max(
    1,
    ...filteredRows.slice(0, 50).map((r) => r.length)
  )

  return (
    <div className='flex h-full w-full flex-col p-4 md:p-6'>
      <div className='flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[var(--cast-card)]'>
        <div className='flex flex-wrap items-center justify-between gap-2.5 border-b border-border/70 px-4 py-2.5'>
          <div className='inline-flex flex-wrap items-center gap-1 rounded-lg bg-muted/60 p-0.5'>
            {sheets.map((sheet, index) => (
              <button
                key={sheet.name}
                type='button'
                onClick={() => setActiveSheet(index)}
                className={`h-7 rounded-md px-3 text-xs font-medium transition-colors ${
                  index === activeSheet
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {sheet.name}
              </button>
            ))}
          </div>
          <div className='relative w-56'>
            <Search className='pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground' />
            <Input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder='搜索单元格内容...'
              className='h-8 bg-background pr-7 pl-8 text-xs shadow-none'
            />
            {keyword ? (
              <button
                type='button'
                onClick={() => setKeyword('')}
                className='absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground'
                aria-label='清空'
              >
                <X className='size-3.5' />
              </button>
            ) : null}
          </div>
        </div>

        <div className='min-h-0 flex-1 overflow-auto'>
          {filteredRows.length === 0 ? (
            <div className='text-muted-foreground flex h-full items-center justify-center text-sm'>
              工作表为空或无匹配结果
            </div>
          ) : (
            <table className='w-full border-collapse text-xs'>
              <thead className='bg-muted/80 sticky top-0 z-10 backdrop-blur-sm'>
                <tr>
                  <th className='border-border text-muted-foreground w-12 border-r border-b px-2 py-2 text-center font-mono'>
                    #
                  </th>
                  {Array.from({ length: colCount }).map((_, ci) => (
                    <th
                      key={ci}
                      className='border-border text-foreground max-w-[260px] truncate border-r border-b px-3 py-2 text-left font-semibold'
                    >
                      {filteredRows[0]?.[ci] || `列 ${ci + 1}`}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredRows.slice(1).map((row, ri) => (
                  <tr
                    key={ri}
                    className='hover:bg-accent/40 transition-colors'
                  >
                    <td className='border-border text-muted-foreground bg-muted/30 border-r border-b px-2 py-1.5 text-center font-mono'>
                      {ri + 2}
                    </td>
                    {Array.from({ length: colCount }).map((_, ci) => (
                      <td
                        key={ci}
                        className='border-border max-w-[260px] truncate border-r border-b px-3 py-1.5'
                        title={row[ci] ?? ''}
                      >
                        {row[ci] ?? ''}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
