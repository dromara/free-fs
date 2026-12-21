import { useEffect, useMemo, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  File,
  Folder,
  FolderOpen,
  Loader2,
  Search,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { extractArchiveEntry, getArchiveTree } from '../api'
import type { ArchiveTreeNode, PreviewMeta } from '../types'

interface ArchiveRendererProps {
  fileId: string
  onOpenInnerFile: (meta: PreviewMeta) => void
}

function filterTree(nodes: ArchiveTreeNode[], query: string): ArchiveTreeNode[] {
  if (!query) return nodes
  const q = query.toLowerCase()
  const result: ArchiveTreeNode[] = []

  for (const node of nodes) {
    if (node.isDirectory) {
      const children = filterTree(node.children || [], query)
      if (children.length > 0 || node.name.toLowerCase().includes(q)) {
        result.push({ ...node, children })
      }
    } else if (node.name.toLowerCase().includes(q)) {
      result.push(node)
    }
  }
  return result
}

function TreeItem({
  node,
  depth,
  defaultExpanded,
  extractingPath,
  onSelectFile,
}: {
  node: ArchiveTreeNode
  depth: number
  defaultExpanded: boolean
  extractingPath: string | null
  onSelectFile: (fullPath: string) => void
}) {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const isExtracting = extractingPath === node.fullPath

  if (node.isDirectory) {
    return (
      <div>
        <button
          type='button'
          onClick={() => setExpanded((e) => !e)}
          className='hover:bg-accent/60 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors'
          style={{ paddingLeft: `${depth * 18 + 8}px` }}
        >
          {expanded ? (
            <ChevronDown className='text-muted-foreground h-4 w-4 shrink-0' />
          ) : (
            <ChevronRight className='text-muted-foreground h-4 w-4 shrink-0' />
          )}
          {expanded ? (
            <FolderOpen className='text-primary h-4 w-4 shrink-0' />
          ) : (
            <Folder className='text-primary h-4 w-4 shrink-0' />
          )}
          <span className='truncate font-medium'>{node.name}</span>
          <span className='text-muted-foreground ml-auto text-xs'>
            {node.children?.length ?? 0}
          </span>
        </button>
        {expanded &&
          node.children?.map((child) => (
            <TreeItem
              key={child.fullPath}
              node={child}
              depth={depth + 1}
              defaultExpanded={defaultExpanded}
              extractingPath={extractingPath}
              onSelectFile={onSelectFile}
            />
          ))}
      </div>
    )
  }

  return (
    <button
      type='button'
      disabled={Boolean(extractingPath)}
      onClick={() => onSelectFile(node.fullPath)}
      className='hover:bg-accent/60 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors disabled:opacity-60'
      style={{ paddingLeft: `${depth * 18 + 28}px` }}
    >
      {isExtracting ? (
        <Loader2 className='text-primary h-4 w-4 shrink-0 animate-spin' />
      ) : (
        <File className='text-muted-foreground h-4 w-4 shrink-0' />
      )}
      <span className='truncate'>{node.name}</span>
    </button>
  )
}

export default function ArchiveRenderer({
  fileId,
  onOpenInnerFile,
}: ArchiveRendererProps) {
  const [tree, setTree] = useState<ArchiveTreeNode[]>([])
  const [keyword, setKeyword] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [extractingPath, setExtractingPath] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    getArchiveTree(fileId)
      .then((nodes) => {
        if (!cancelled) setTree(nodes || [])
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '压缩包目录解析失败')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [fileId])

  const filteredTree = useMemo(
    () => filterTree(tree, keyword.trim()),
    [tree, keyword]
  )

  const handleSelectFile = async (innerPath: string) => {
    setExtractingPath(innerPath)
    try {
      const meta = await extractArchiveEntry(fileId, innerPath)
      onOpenInnerFile(meta)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : '提取压缩包内文件失败')
    } finally {
      setExtractingPath(null)
    }
  }

  if (loading) {
    return (
      <div className='text-muted-foreground flex h-full w-full items-center justify-center gap-2'>
        <Loader2 className='text-primary h-6 w-6 animate-spin' />
        <span className='text-sm'>正在解析压缩包目录...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className='text-destructive flex h-full w-full items-center justify-center p-6 text-sm'>
        {error}
      </div>
    )
  }

  return (
    <div className='flex h-full w-full flex-col p-3 md:p-6'>
      <div className='bg-card border-border/70 mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col overflow-hidden rounded-xl border shadow-lg'>
        <div className='border-border/60 bg-muted/40 flex items-center justify-between gap-3 border-b px-4 py-2.5'>
          <span className='text-muted-foreground text-xs font-medium'>
            点击文件可直接在当前预览器中打开
          </span>
          <div className='relative w-56'>
            <Search className='text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2' />
            <Input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder='筛选压缩包内容...'
              className='h-7 pl-8 text-xs'
            />
          </div>
        </div>
        <div className='min-h-0 flex-1 overflow-auto p-3'>
          {filteredTree.length === 0 ? (
            <div className='text-muted-foreground flex h-full items-center justify-center text-sm'>
              压缩包为空或无匹配文件
            </div>
          ) : (
            filteredTree.map((node) => (
              <TreeItem
                key={node.fullPath}
                node={node}
                depth={0}
                defaultExpanded={Boolean(keyword.trim())}
                extractingPath={extractingPath}
                onSelectFile={handleSelectFile}
              />
            ))
          )}
        </div>
      </div>
    </div>
  )
}
