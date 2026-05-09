import { useState } from 'react'
import { Plus, Pencil, Trash2, X, Check } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import * as labelsApi from '../api/labels'
import type { Label } from '../types'

interface LabelManagerProps {
  datasetId: number
  labels: Label[]
}

const COLORS = [
  '#EF4444', '#F97316', '#EAB308', '#22C55E', '#14B8A6',
  '#3B82F6', '#6366F1', '#8B5CF6', '#EC4899', '#78716C',
]

export default function LabelManager({ datasetId, labels }: LabelManagerProps) {
  const queryClient = useQueryClient()
  const [editingId, setEditingId] = useState<number | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [formName, setFormName] = useState('')
  const [formColor, setFormColor] = useState(COLORS[0])
  const [formDesc, setFormDesc] = useState('')

  const createMutation = useMutation({
    mutationFn: () =>
      labelsApi.createLabel(datasetId, {
        name: formName,
        color: formColor,
        description: formDesc,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['labels', datasetId] })
      resetForm()
    },
  })

  const updateMutation = useMutation({
    mutationFn: (labelId: number) =>
      labelsApi.updateLabel(datasetId, labelId, {
        name: formName,
        color: formColor,
        description: formDesc,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['labels', datasetId] })
      resetForm()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (labelId: number) => labelsApi.deleteLabel(datasetId, labelId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['labels', datasetId] })
    },
  })

  const resetForm = () => {
    setFormName('')
    setFormColor(COLORS[0])
    setFormDesc('')
    setEditingId(null)
    setShowCreate(false)
  }

  const startEdit = (label: Label) => {
    setEditingId(label.id)
    setFormName(label.name)
    setFormColor(label.color)
    setFormDesc(label.description)
    setShowCreate(true)
  }

  const handleSubmit = () => {
    if (!formName.trim()) return
    if (editingId) {
      updateMutation.mutate(editingId)
    } else {
      createMutation.mutate()
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-gray-900">Labels</h3>
        {!showCreate && (
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1 px-3 py-1.5 bg-blue-500 text-white text-sm rounded-lg hover:bg-blue-600"
          >
            <Plus className="w-4 h-4" /> New Label
          </button>
        )}
      </div>

      {showCreate && (
        <div className="border border-gray-200 rounded-lg p-4 space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
            <input
              type="text"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Label name"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Color</label>
            <div className="flex gap-2 flex-wrap">
              {COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setFormColor(c)}
                  className={`w-7 h-7 rounded-full border-2 ${
                    formColor === c ? 'border-gray-800 scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <input
              type="text"
              value={formDesc}
              onChange={(e) => setFormDesc(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Optional description"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleSubmit}
              disabled={!formName.trim() || createMutation.isPending || updateMutation.isPending}
              className="flex items-center gap-1 px-3 py-1.5 bg-blue-500 text-white text-sm rounded-lg hover:bg-blue-600 disabled:opacity-50"
            >
              <Check className="w-4 h-4" /> Save
            </button>
            <button
              onClick={resetForm}
              className="px-3 py-1.5 border border-gray-300 text-sm rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {labels.map((label) => (
          <div
            key={label.id}
            className="flex items-center gap-3 p-3 bg-white border border-gray-200 rounded-lg"
          >
            <div
              className="w-5 h-5 rounded-full flex-shrink-0"
              style={{ backgroundColor: label.color }}
            />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-gray-900">{label.name}</div>
              {label.description && (
                <div className="text-xs text-gray-500 truncate">{label.description}</div>
              )}
            </div>
            {label.annotation_count !== undefined && (
              <span className="text-xs text-gray-400">{label.annotation_count}</span>
            )}
            <button
              onClick={() => startEdit(label)}
              className="p-1 text-gray-400 hover:text-gray-600"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                if (window.confirm('Delete this label? Associated annotations will also be deleted.')) {
                  deleteMutation.mutate(label.id)
                }
              }}
              className="p-1 text-gray-400 hover:text-red-500"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
        {labels.length === 0 && !showCreate && (
          <p className="text-sm text-gray-500 text-center py-4">
            No labels yet. Create one to start annotating.
          </p>
        )}
      </div>
    </div>
  )
}
