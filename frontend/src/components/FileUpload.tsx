import { useCallback, useState } from 'react'
import { Upload } from 'lucide-react'

interface FileUploadProps {
  onUpload: (files: File[]) => void
  uploading: boolean
}

export default function FileUpload({ onUpload, uploading }: FileUploadProps) {
  const [dragOver, setDragOver] = useState(false)

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return
      onUpload(Array.from(files))
    },
    [onUpload]
  )

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        handleFiles(e.dataTransfer.files)
      }}
      className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
        dragOver
          ? 'border-blue-500 bg-blue-50'
          : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50'
      }`}
      onClick={() => {
        const input = document.createElement('input')
        input.type = 'file'
        input.multiple = true
        input.onchange = (e) => {
          const target = e.target as HTMLInputElement
          handleFiles(target.files)
        }
        input.click()
      }}
    >
      <Upload className="w-10 h-10 text-gray-400 mx-auto mb-3" />
      {uploading ? (
        <p className="text-sm text-gray-600">Uploading files...</p>
      ) : (
        <>
          <p className="text-sm text-gray-600 mb-1">
            Click or drag files here to upload
          </p>
          <p className="text-xs text-gray-400">
            Images: jpg, png, gif, bmp, webp · Text: txt, json, csv
          </p>
        </>
      )}
    </div>
  )
}
