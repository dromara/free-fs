import { useWorkspaceStore } from '@/store/workspace'
import { FilePreviewCore } from './FilePreviewCore'
import { usePreviewStore } from './store'

export function FilePreviewModal() {
  const { isOpen, currentFile, navigationFiles, closePreview, goPrev, goNext } =
    usePreviewStore()
  const currentWorkspace = useWorkspaceStore((s) =>
    s.workspaces.find((w) => w.id === s.currentWorkspaceId)
  )

  if (!isOpen || !currentFile) return null

  const currentIndex = navigationFiles.findIndex((f) => f.id === currentFile.id)
  const canPrev = currentIndex > 0
  const canNext =
    currentIndex >= 0 && currentIndex < navigationFiles.length - 1

  const handleOpenInNewTab = currentWorkspace?.slug
    ? () => {
        window.open(
          `/w/${encodeURIComponent(currentWorkspace.slug)}/preview/${encodeURIComponent(currentFile.id)}`,
          '_blank',
          'noopener,noreferrer'
        )
      }
    : undefined

  return (
    <div
      role='dialog'
      aria-modal='true'
      aria-label={currentFile.displayName}
      className='fixed inset-0 z-50'
    >
      <FilePreviewCore
        fileId={currentFile.id}
        fallbackName={currentFile.displayName}
        fallbackExtension={currentFile.suffix}
        fallbackSize={currentFile.size}
        counterLabel={
          navigationFiles.length > 1 && currentIndex >= 0
            ? `${currentIndex + 1} / ${navigationFiles.length}`
            : undefined
        }
        canPrev={canPrev}
        canNext={canNext}
        onPrev={goPrev}
        onNext={goNext}
        onOpenInNewTab={handleOpenInNewTab}
        onClose={closePreview}
      />
    </div>
  )
}
