import { useState } from 'react'
import { X } from 'lucide-react'
import { apiClient } from '../api/client'

interface ExportDialogProps {
  datasetId: number
  open: boolean
  onClose: () => void
}

export default function ExportDialog({ datasetId, open, onClose }: ExportDialogProps) {
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!open) return null

  const handleExport = async (format: 'jsonl' | 'csv' | 'coco') => {
    setExporting(true)
    setError(null)
    try {
      const blob = await apiClient.download(
        `/datasets/${datasetId}/export?format=${format}`
      )
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const ext = format === 'coco' ? 'json' : format
      a.download = `dataset_export.${ext}`
      a.click()
      URL.revokeObjectURL(url)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-96">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Export Dataset</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-700 rounded text-sm">
            {error}
          </div>
        )}

        <div className="space-y-3">
          {(['jsonl', 'csv', 'coco'] as const).map((format) => (
            <button
              key={format}
              onClick={() => handleExport(format)}
              disabled={exporting}
              className="w-full px-4 py-3 border border-gray-200 rounded-lg text-left hover:bg-gray-50 disabled:opacity-50"
            >
              <div className="font-medium text-sm">
                {format.toUpperCase()} Format
              </div>
              <div className="text-xs text-gray-500 mt-1">
                {format === 'jsonl' && 'JSON Lines - one annotation per line'}
                {format === 'csv' && 'CSV spreadsheet format'}
                {format === 'coco' && 'COCO format for object detection'}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
