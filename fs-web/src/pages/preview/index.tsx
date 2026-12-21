import { useNavigate, useParams } from 'react-router-dom'
import { FilePreviewCore } from '@/components/file-preview/FilePreviewCore'

export default function StandalonePreviewPage() {
  const { slug = '', fileId = '' } = useParams<{
    slug: string
    fileId: string
  }>()
  const navigate = useNavigate()

  if (!fileId) return null

  return (
    <div className='h-screen w-screen overflow-hidden'>
      <FilePreviewCore
        fileId={fileId}
        onBackToFiles={() => navigate(`/w/${slug}/files`)}
      />
    </div>
  )
}
