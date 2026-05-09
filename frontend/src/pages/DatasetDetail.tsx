import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Upload,
  Tag,
  Download,
  Play,
  CheckCircle,
  Clock,
  Trash2,
} from 'lucide-react'
import { getDataset, getProgress } from '../api/datasets'
import { listItems, importFiles } from '../api/items'
import { listLabels } from '../api/labels'
import { useAnnotationStore } from '../stores/useAnnotationStore'
import ProgressBar from '../components/ProgressBar'
import FileUpload from '../components/FileUpload'
import ExportDialog from '../components/ExportDialog'
import LabelManager from '../components/LabelManager'

export default function DatasetDetail() {
  const { id } = useParams<{ id: string }>()
  const datasetId = Number(id)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const setLabels = useAnnotationStore((s) => s.setLabels)

  const [activeTab, setActiveTab] = useState<'items' | 'labels'>('items')
  const [showImport, setShowImport] = useState(false)
  const [showExport, setShowExport] = useState(false)

  const { data: datasetData, isLoading: dsLoading } = useQuery({
    queryKey: ['dataset', datasetId],
    queryFn: () => getDataset(datasetId),
    enabled: !!datasetId,
  })

  const { data: progressData } = useQuery({
    queryKey: ['progress', datasetId],
    queryFn: () => getProgress(datasetId),
    enabled: !!datasetId,
  })

  const { data: itemsData, isLoading: itemsLoading } = useQuery({
    queryKey: ['items', datasetId],
    queryFn: () => listItems(datasetId, { page_size: 100 }),
    enabled: !!datasetId,
  })

  const { data: labelsData } = useQuery({
    queryKey: ['labels', datasetId],
    queryFn: () => listLabels(datasetId),
    enabled: !!datasetId,
  })

  // Sync labels to store
  if (labelsData?.data) {
    const storeLabels = useAnnotationStore.getState().labels
    if (JSON.stringify(storeLabels) !== JSON.stringify(labelsData.data)) {
      setLabels(labelsData.data)
    }
  }

  const importMutation = useMutation({
    mutationFn: (files: File[]) => importFiles(datasetId, files),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items', datasetId] })
      queryClient.invalidateQueries({ queryKey: ['dataset', datasetId] })
      setShowImport(false)
    },
  })

  const dataset = datasetData?.data
  const items = itemsData?.data?.items || []
  const progress = progressData?.data

  if (dsLoading) {
    return <div className="text-center py-12 text-gray-500">Loading...</div>
  }

  if (!dataset) {
    return <div className="text-center py-12 text-gray-500">Dataset not found</div>
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <Link to="/" className="text-gray-400 hover:text-gray-600">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">{dataset.name}</h1>
        <span
          className={`px-2 py-1 rounded-full text-xs font-medium ${
            dataset.data_type === 'image'
              ? 'bg-blue-100 text-blue-700'
              : 'bg-green-100 text-green-700'
          }`}
        >
          {dataset.data_type}
        </span>
      </div>

      {dataset.description && (
        <p className="text-gray-600 mb-4">{dataset.description}</p>
      )}

      {/* Progress */}
      {progress && (
        <div className="mb-6">
          <ProgressBar
            current={progress.annotated_items}
            total={progress.total_items}
          />
        </div>
      )}

      {/* Action bar */}
      <div className="flex gap-3 mb-6">
        <button
          onClick={() => setShowImport(!showImport)}
          className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50"
        >
          <Upload className="w-4 h-4" /> Import
        </button>
        <button
          onClick={() => setShowExport(true)}
          className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50"
        >
          <Download className="w-4 h-4" /> Export
        </button>
        {items.length > 0 && (
          <button
            onClick={() => navigate(`/workbench/${datasetId}/${items[0].id}`)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg text-sm hover:bg-blue-600 font-medium"
          >
            <Play className="w-4 h-4" /> Start Annotating
          </button>
        )}
      </div>

      {/* Import zone */}
      {showImport && (
        <div className="mb-6">
          <FileUpload
            onUpload={(files) => importMutation.mutate(files)}
            uploading={importMutation.isPending}
          />
          {importMutation.isError && (
            <p className="mt-2 text-sm text-red-600">
              {importMutation.error.message}
            </p>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-gray-200 mb-4">
        <button
          onClick={() => setActiveTab('items')}
          className={`px-4 py-2 text-sm font-medium border-b-2 ${
            activeTab === 'items'
              ? 'border-blue-500 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Items ({items.length})
        </button>
        <button
          onClick={() => setActiveTab('labels')}
          className={`px-4 py-2 text-sm font-medium border-b-2 ${
            activeTab === 'labels'
              ? 'border-blue-500 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <span className="flex items-center gap-1">
            <Tag className="w-4 h-4" /> Labels
          </span>
        </button>
      </div>

      {/* Items tab */}
      {activeTab === 'items' && (
        <div>
          {itemsLoading ? (
            <div className="text-center py-8 text-gray-500">Loading items...</div>
          ) : items.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No items yet. Import files to get started.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-2 px-3 font-medium text-gray-600">ID</th>
                    <th className="text-left py-2 px-3 font-medium text-gray-600">Filename</th>
                    <th className="text-left py-2 px-3 font-medium text-gray-600">Status</th>
                    <th className="text-left py-2 px-3 font-medium text-gray-600">Annotations</th>
                    <th className="text-right py-2 px-3 font-medium text-gray-600">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b border-gray-100 hover:bg-gray-50"
                    >
                      <td className="py-2 px-3 text-gray-500">{item.id}</td>
                      <td className="py-2 px-3 text-gray-900">{item.filename}</td>
                      <td className="py-2 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                            item.status === 'annotated'
                              ? 'bg-green-100 text-green-700'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {item.status === 'annotated' ? (
                            <CheckCircle className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          {item.status}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-gray-500">{item.annotation_count}</td>
                      <td className="py-2 px-3 text-right">
                        <button
                          onClick={() =>
                            navigate(`/workbench/${datasetId}/${item.id}`)
                          }
                          className="text-blue-500 hover:text-blue-700 text-sm"
                        >
                          Annotate
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Labels tab */}
      {activeTab === 'labels' && (
        <LabelManager
          datasetId={datasetId}
          labels={labelsData?.data || []}
        />
      )}

      {/* Export dialog */}
      <ExportDialog
        datasetId={datasetId}
        open={showExport}
        onClose={() => setShowExport(false)}
      />
    </div>
  )
}
