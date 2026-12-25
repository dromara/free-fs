import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  getHomeInfo,
  HOME_INFO_REFETCH_INTERVAL_MS,
  type HomeUsedBytesUnit,
} from '@/api/home'
import type { FileItem } from '@/types/file'
import { formatFileListDisplayTime, formatFileSize } from '@/utils/format'
import { openFilePreviewWithToken } from '@/utils/preview'
import { resolveResourceUrl } from '@/utils/resource-url'
import { Eye } from 'lucide-react'
import { FileIcon } from '@/components/file-icon'
import { GifThumbnail } from '@/components/gif-thumbnail'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'

function RecentFilesTableInner({ files }: { files: FileItem[] }) {
  const { t } = useTranslation('home')
  const navigate = useNavigate()
  const { slug } = useParams<{ slug: string }>()

  const openItem = React.useCallback(
    async (file: FileItem) => {
      if (file.isDir) {
        navigate(`/w/${slug}/files?parentId=${file.id}`)
        return
      }
      await openFilePreviewWithToken(
        file,
        import.meta.env.VITE_API_BASE_URL,
        files
      )
    },
    [files, navigate, slug]
  )

  return (
    <>
      <div className='mb-3 flex items-center justify-between gap-3'>
        <div className='flex items-center gap-2'>
          <h2 className='text-sm font-semibold text-foreground'>
            {t('recentFiles.title')}
          </h2>
          {files.length > 0 ? (
            <span className='inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 font-mono text-[11px] font-medium text-muted-foreground tabular-nums'>
              {files.length}
            </span>
          ) : null}
        </div>
        <Link
          to={`/w/${slug}/files`}
          className='text-brand-text hover:underline text-compact font-medium transition-colors'
        >
          {t('recentFiles.manageLink')}
        </Link>
      </div>

      <div className='mb-6 overflow-hidden rounded-xl border border-border bg-card shadow-[var(--cast-card)]'>
        <Table containerClassName='overflow-visible'>
          <TableHeader className='bg-muted/50 [&_tr]:border-b [&_tr]:border-border/60'>
            <TableRow className='hover:bg-transparent'>
              <TableHead className='text-muted-foreground h-9 px-4 text-left text-xs font-medium'>
                {t('recentFiles.colName')}
              </TableHead>
              <TableHead className='text-muted-foreground h-9 min-w-[11rem] px-4 text-left text-xs font-medium'>
                {t('recentFiles.colModified')}
              </TableHead>
              <TableHead className='text-muted-foreground h-9 px-4 text-right text-xs font-medium'>
                {t('recentFiles.colSize')}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {files.length > 0 ? (
              files.map((file) => (
                <TableRow
                  key={file.id}
                  className='group h-11 border-b border-border/50 last:border-b-0 transition-colors duration-100 hover:bg-muted/50 cursor-pointer'
                  onDoubleClick={() => void openItem(file)}
                >
                  <TableCell className='h-11 align-middle px-4 py-1'>
                    <div className='flex min-w-0 items-center justify-between gap-3'>
                      <div className='flex min-w-0 items-center gap-2.5'>
                        <span className='flex size-7 shrink-0 items-center justify-center rounded-md bg-muted/60'>
                          {file.thumbnailUrl && file.suffix?.toLowerCase() === 'gif' ? (
                            <GifThumbnail
                              src={resolveResourceUrl(file.thumbnailUrl)}
                              alt={file.displayName}
                              className='size-6 rounded'
                              width={48}
                              height={48}
                            />
                          ) : file.thumbnailUrl ? (
                            <img
                              src={resolveResourceUrl(file.thumbnailUrl)}
                              alt=''
                              className='size-6 rounded object-cover'
                            />
                          ) : (
                            <FileIcon
                              type={
                                file.isDir ? 'folder' : file.suffix || 'default'
                              }
                              size={18}
                            />
                          )}
                        </span>
                        <span
                          className='min-w-0 truncate text-compact font-medium text-foreground'
                          title={file.displayName}
                        >
                          {file.displayName}
                        </span>
                      </div>
                      <Button
                        type='button'
                        variant='ghost'
                        size='icon'
                        className='h-7 w-7 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100'
                        aria-label={`打开 ${file.displayName}`}
                        onClick={(e) => {
                          e.stopPropagation()
                          void openItem(file)
                        }}
                      >
                        <Eye className='size-4 text-muted-foreground' />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell className='text-muted-foreground h-11 align-middle px-4 py-1 text-xs tabular-nums'>
                    {formatFileListDisplayTime(file.updateTime)}
                  </TableCell>
                  <TableCell className='text-muted-foreground h-11 align-middle px-4 py-1 text-right text-xs tabular-nums'>
                    {file.isDir ? '—' : formatFileSize(file.size)}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow className='border-b-0 hover:bg-transparent'>
                <TableCell
                  colSpan={3}
                  className='text-muted-foreground h-28 text-center'
                >
                  {t('recentFiles.empty')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </>
  )
}

function TableSkeleton() {
  return (
    <div className='space-y-4'>
      <div className='flex items-center justify-between'>
        <Skeleton className='h-7 w-24' />
        <Skeleton className='h-5 w-16' />
      </div>
      <div className='overflow-hidden rounded-xl'>
        <div className='space-y-0'>
          <Skeleton className='h-11 w-full rounded-none' />
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className='h-11 w-full rounded-none' />
          ))}
        </div>
      </div>
    </div>
  )
}

export function RecentFilesTable({ unit }: { unit: HomeUsedBytesUnit }) {
  const { t } = useTranslation('home')
  const { slug } = useParams<{ slug: string }>()
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['homeInfo', 'summary', slug, unit],
    queryFn: () => getHomeInfo({ unit }),
    staleTime: 30_000,
    refetchInterval: HOME_INFO_REFETCH_INTERVAL_MS,
  })

  const files = data?.recentFiles ?? []

  return (
    <div className='px-4 lg:px-6'>
      <Card className='border-0 bg-transparent p-0 shadow-none'>
        {isLoading ? (
          <TableSkeleton />
        ) : isError ? (
          <div className='text-muted-foreground py-8 text-center text-sm'>
            {t('recentFiles.loadFailed')}
            <Button
              variant='outline'
              size='sm'
              className='mt-3'
              onClick={() => void refetch()}
            >
              {t('recentFiles.retry')}
            </Button>
          </div>
        ) : (
          <RecentFilesTableInner files={files} />
        )}
      </Card>
    </div>
  )
}
