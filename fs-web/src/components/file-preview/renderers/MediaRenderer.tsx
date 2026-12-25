import { Music } from 'lucide-react'
import { buildPreviewStreamUrl } from '../api'

interface MediaRendererProps {
  streamUrl: string
  fileName: string
  mode: 'video' | 'audio'
}

export default function MediaRenderer({
  streamUrl,
  fileName,
  mode,
}: MediaRendererProps) {
  const src = buildPreviewStreamUrl(streamUrl)

  if (mode === 'video') {
    return (
      <div className='flex h-full w-full items-center justify-center p-4 md:p-8'>
        <video
          key={src}
          src={src}
          controls
          autoPlay
          playsInline
          className='max-h-[82vh] max-w-[90vw] rounded-xl bg-black shadow-2xl outline-none'
        />
      </div>
    )
  }

  return (
    <div className='flex h-full w-full items-center justify-center p-6'>
      <div className='bg-card border-border/70 flex w-full max-w-md flex-col items-center gap-6 rounded-2xl border p-8 shadow-xl'>
        <div className='bg-primary/10 text-primary flex h-24 w-24 items-center justify-center rounded-2xl'>
          <Music className='h-11 w-11' />
        </div>
        <div className='w-full text-center'>
          <p className='text-foreground truncate text-base font-semibold' title={fileName}>
            {fileName}
          </p>
        </div>
        <audio key={src} src={src} controls autoPlay className='w-full' />
      </div>
    </div>
  )
}
