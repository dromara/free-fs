export type PreviewFileType =
  | 'image'
  | 'video'
  | 'audio'
  | 'pdf'
  | 'word'
  | 'excel'
  | 'ppt'
  | 'code'
  | 'markdown'
  | 'text'
  | 'archive'
  | 'tif'
  | 'drawio'
  | 'other'

export interface PreviewMeta {
  fileId: string
  fileName: string
  extension?: string
  fileSize?: number
  fileType: PreviewFileType
  streamUrl?: string
  needConvert?: boolean
  supported: boolean
  message?: string
}

export interface ArchiveTreeNode {
  name: string
  fullPath: string
  isDirectory: boolean
  children?: ArchiveTreeNode[]
}
