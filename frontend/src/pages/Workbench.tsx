import React, { useEffect, useCallback, useRef } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Square,
  Pen,
  Type,
  Trash2,
} from 'lucide-react'
import { getDataset } from '../api/datasets'
import { listItems, getItem, getFileUrl } from '../api/items'
import { listAnnotations, batchAnnotations, deleteAnnotation } from '../api/annotations'
import { listLabels } from '../api/labels'
import { useAnnotationStore } from '../stores/useAnnotationStore'
import ImageAnnotator from '../components/ImageAnnotator'
import TextAnnotator from '../components/TextAnnotator'
import type {
  Annotation,
  BboxShapeData,
  PolygonShapeData,
  TextClassificationShapeData,
  TextSpanShapeData,
} from '../types'

export default function Workbench() {
  const { datasetId, itemId } = useParams<{ datasetId: string; itemId: string }>()
  const dsId = Number(datasetId)
  const itId = Number(itemId)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const store = useAnnotationStore()
  const {
    annotations,
    labels,
    items,
    setAnnotations,
    setItems,
    setLabels,
    setSaveStatus,
    saveStatus,
    setSelectedItemIndex,
    selectedItemIndex,
  } = store

  const [activeToolMode, setActiveToolMode] = React.useState<'bbox' | 'polygon' | null>(null)
  const [selectedAnnotationId, setSelectedAnnotationId] = React.useState<number | null>(null)
  const [textMode, setTextMode] = React.useState<'classification' | 'span'>('span')

  // Queries
  const { data: datasetData } = useQuery({
    queryKey: ['dataset', dsId],
    queryFn: () => getDataset(dsId),
    enabled: !!dsId,
  })

  const { data: itemsData } = useQuery({
    queryKey: ['items', dsId],
    queryFn: () => listItems(dsId, { page_size: 500 }),
    enabled: !!dsId,
  })

  const { data: annotationsData } = useQuery({
    queryKey: ['annotations', itId],
    queryFn: () => listAnnotations(itId),
    enabled: !!itId,
  })

  const { data: labelsData } = useQuery({
    queryKey: ['labels', dsId],
    queryFn: () => listLabels(dsId),
    enabled: !!dsId,
  })

  const { data: itemData } = useQuery({
    queryKey: ['item', itId],
    queryFn: () => getItem(itId),
    enabled: !!itId,
  })

  // Sync data to store
  useEffect(() => {
    if (itemsData?.data?.items) setItems(itemsData.data.items)
  }, [itemsData, setItems])

  useEffect(() => {
    if (annotationsData?.data) setAnnotations(annotationsData.data)
  }, [annotationsData, setAnnotations])

  useEffect(() => {
    if (labelsData?.data) setLabels(labelsData.data)
  }, [labelsData, setLabels])

  // Set current item index
  useEffect(() => {
    if (items.length > 0) {
      const idx = items.findIndex((i) => i.id === itId)
      if (idx >= 0) setSelectedItemIndex(idx)
    }
  }, [items, itId, setSelectedItemIndex])

  // Batch save mutation
  const saveMutation = useMutation({
    mutationFn: (data: { itemId: number; anns: Annotation[] }) =>
      batchAnnotations(
        data.itemId,
        data.anns.map((a) => ({
          label_id: a.label_id,
          annotation_type: a.annotation_type,
          shape_data: a.shape_data,
        }))
      ),
    onSuccess: () => {
      setSaveStatus('saved')
      queryClient.invalidateQueries({ queryKey: ['annotations', itId] })
      queryClient.invalidateQueries({ queryKey: ['items', dsId] })
    },
    onError: () => {
      setSaveStatus('idle')
    },
  })

  // Auto-save with debounce
  const scheduleAutoSave = useCallback(() => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    setSaveStatus('saving')
    saveTimerRef.current = setTimeout(() => {
      const state = useAnnotationStore.getState()
      if (state.currentItemId) {
        saveMutation.mutate({
          itemId: state.currentItemId,
          anns: state.annotations,
        })
      }
    }, 1000)
  }, [saveMutation, setSaveStatus])

  // Save on annotations change
  useEffect(() => {
    scheduleAutoSave()
  }, [annotations, scheduleAutoSave])

  // Before unload save
  useEffect(() => {
    const handler = () => {
      const state = useAnnotationStore.getState()
      if (state.currentItemId) {
        const data = JSON.stringify({
          annotations: state.annotations.map((a) => ({
            label_id: a.label_id,
            annotation_type: a.annotation_type,
            shape_data: a.shape_data,
          })),
        })
        navigator.sendBeacon(
          `/api/v1/items/${state.currentItemId}/annotations/batch`,
          new Blob([data], { type: 'application/json' })
        )
      }
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [])

  // Navigation
  const navigateToItem = useCallback(
    (index: number) => {
      if (index >= 0 && index < items.length) {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
        const state = useAnnotationStore.getState()
        if (state.currentItemId) {
          batchAnnotations(state.currentItemId, state.annotations.map((a) => ({
            label_id: a.label_id,
            annotation_type: a.annotation_type,
            shape_data: a.shape_data,
          }))).then(() => {
            navigate(`/workbench/${dsId}/${items[index].id}`)
          })
        } else {
          navigate(`/workbench/${dsId}/${items[index].id}`)
        }
      }
    },
    [items, dsId, navigate]
  )

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return

      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault()
        navigateToItem(selectedItemIndex + 1)
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault()
        navigateToItem(selectedItemIndex - 1)
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedAnnotationId) {
          handleDeleteAnnotation(selectedAnnotationId)
        }
      } else if (e.key === 'b' || e.key === 'B') {
        setActiveToolMode((prev) => (prev === 'bbox' ? null : 'bbox'))
      } else if (e.key === 'p' || e.key === 'P') {
        setActiveToolMode((prev) => (prev === 'polygon' ? null : 'polygon'))
      } else if (e.key === 'Escape') {
        setActiveToolMode(null)
        setSelectedAnnotationId(null)
      } else if (e.ctrlKey && e.key === 's') {
        e.preventDefault()
        scheduleAutoSave()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [selectedItemIndex, selectedAnnotationId, scheduleAutoSave, navigateToItem])

  // Create annotation
  const handleCreateAnnotation = (
    type: 'bbox' | 'polygon',
    shapeData: BboxShapeData | PolygonShapeData
  ) => {
    const currentLabels = useAnnotationStore.getState().labels
    if (currentLabels.length === 0) {
      alert('Please create at least one label first.')
      return
    }
    const label = currentLabels[0]

    const newAnnotation: Annotation = {
      id: Date.now(),
      item_id: itId,
      label_id: label.id,
      label_name: label.name,
      label_color: label.color,
      annotation_type: type,
      shape_data: shapeData,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    setAnnotations([...useAnnotationStore.getState().annotations, newAnnotation])
    setSelectedAnnotationId(newAnnotation.id)
  }

  const handleDeleteAnnotation = async (annotationId: number) => {
    const state = useAnnotationStore.getState()
    const ann = state.annotations.find((a) => a.id === annotationId)
    if (!ann) return

    setAnnotations(state.annotations.filter((a) => a.id !== annotationId))
    setSelectedAnnotationId(null)

    if (ann.id < 1000000) {
      try {
        await deleteAnnotation(ann.id)
      } catch {
        // batch save will handle sync
      }
    }

    scheduleAutoSave()
  }

  // Text annotation handlers
  const handleCreateClassification = (labelId: number) => {
    const label = labels.find((l) => l.id === labelId)
    if (!label) return

    const newAnnotation: Annotation = {
      id: Date.now(),
      item_id: itId,
      label_id: labelId,
      label_name: label.name,
      label_color: label.color,
      annotation_type: 'text_classification',
      shape_data: { text: '' } as TextClassificationShapeData,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    setAnnotations([...useAnnotationStore.getState().annotations, newAnnotation])
    scheduleAutoSave()
  }

  const handleCreateSpan = (start: number, end: number, labelId: number) => {
    const label = labels.find((l) => l.id === labelId)
    if (!label) return

    const meta = itemData?.data?.metadata as Record<string, unknown> | undefined
    const textContent = meta?.content ? String(meta.content) : itemData?.data?.filename || ''

    const newAnnotation: Annotation = {
      id: Date.now(),
      item_id: itId,
      label_id: labelId,
      label_name: label.name,
      label_color: label.color,
      annotation_type: 'text_span',
      shape_data: {
        text: textContent.slice(start, end),
        spans: [{ start, end, text: textContent.slice(start, end), label_id: labelId }],
      } as TextSpanShapeData,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    setAnnotations([...useAnnotationStore.getState().annotations, newAnnotation])
    scheduleAutoSave()
  }

  const dataset = datasetData?.data
  const item = itemData?.data
  const isImage = dataset?.data_type === 'image'
  const itemIdx = items.findIndex((i) => i.id === itId)

  return (
    <div className="h-[calc(100vh-80px)] flex flex-col">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 bg-white border-b border-gray-200">
        <div className="flex items-center gap-3">
          <Link to={`/datasets/${dsId}`} className="text-gray-400 hover:text-gray-600">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <span className="text-sm text-gray-600">{dataset?.name || 'Loading...'}</span>
          <span className="text-gray-300">|</span>
          <span className="text-sm text-gray-900 font-medium">
            {item?.filename || 'Loading...'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`text-xs px-2 py-1 rounded ${
              saveStatus === 'saved'
                ? 'text-green-600 bg-green-50'
                : saveStatus === 'saving'
                ? 'text-yellow-600 bg-yellow-50'
                : 'text-gray-400'
            }`}
          >
            {saveStatus === 'saved'
              ? 'Saved'
              : saveStatus === 'saving'
              ? 'Saving...'
              : 'Unsaved changes'}
          </span>
          <button
            onClick={() => navigateToItem(itemIdx - 1)}
            disabled={itemIdx <= 0}
            className="p-1.5 text-gray-400 hover:text-gray-600 disabled:opacity-30"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <span className="text-xs text-gray-500">
            {itemIdx + 1}/{items.length}
          </span>
          <button
            onClick={() => navigateToItem(itemIdx + 1)}
            disabled={itemIdx >= items.length - 1}
            className="p-1.5 text-gray-400 hover:text-gray-600 disabled:opacity-30"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Three-column layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: Item list */}
        <div className="w-48 border-r border-gray-200 overflow-y-auto bg-white">
          {items.map((itm, idx) => (
            <button
              key={itm.id}
              onClick={() => navigateToItem(idx)}
              className={`w-full text-left px-3 py-2 border-b border-gray-100 text-sm ${
                itm.id === itId
                  ? 'bg-blue-50 border-l-2 border-l-blue-500'
                  : 'hover:bg-gray-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="truncate text-xs">{itm.filename}</span>
                <span
                  className={`w-2 h-2 rounded-full flex-shrink-0 ${
                    itm.status === 'annotated' ? 'bg-green-400' : 'bg-gray-300'
                  }`}
                />
              </div>
            </button>
          ))}
        </div>

        {/* Center: Canvas/Text area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Tool bar for image mode */}
          {isImage && (
            <div className="flex items-center gap-2 px-4 py-2 bg-gray-50 border-b border-gray-200">
              <button
                onClick={() =>
                  setActiveToolMode((prev) => (prev === 'bbox' ? null : 'bbox'))
                }
                className={`flex items-center gap-1 px-3 py-1.5 text-sm rounded-lg ${
                  activeToolMode === 'bbox'
                    ? 'bg-blue-500 text-white'
                    : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Square className="w-4 h-4" /> BBox
              </button>
              <button
                onClick={() =>
                  setActiveToolMode((prev) => (prev === 'polygon' ? null : 'polygon'))
                }
                className={`flex items-center gap-1 px-3 py-1.5 text-sm rounded-lg ${
                  activeToolMode === 'polygon'
                    ? 'bg-blue-500 text-white'
                    : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Pen className="w-4 h-4" /> Polygon
              </button>
              <span className="text-xs text-gray-400 ml-2">
                {activeToolMode === 'bbox'
                  ? 'Click and drag to draw a bounding box'
                  : activeToolMode === 'polygon'
                  ? 'Click to add points, double-click to close'
                  : 'Select a tool or click annotations to select'}
              </span>
            </div>
          )}

          {/* Text mode toolbar */}
          {!isImage && (
            <div className="flex items-center gap-2 px-4 py-2 bg-gray-50 border-b border-gray-200">
              <button
                onClick={() => setTextMode('classification')}
                className={`flex items-center gap-1 px-3 py-1.5 text-sm rounded-lg ${
                  textMode === 'classification'
                    ? 'bg-blue-500 text-white'
                    : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Type className="w-4 h-4" /> Classification
              </button>
              <button
                onClick={() => setTextMode('span')}
                className={`flex items-center gap-1 px-3 py-1.5 text-sm rounded-lg ${
                  textMode === 'span'
                    ? 'bg-blue-500 text-white'
                    : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Pen className="w-4 h-4" /> Span Labeling
              </button>
            </div>
          )}

          {/* Canvas/Text content */}
          <div className="flex-1 overflow-hidden">
            {isImage ? (
              item && (
                <ImageAnnotator
                  imageUrl={getFileUrl(itId)}
                  annotations={annotations}
                  labels={labels}
                  selectedAnnotationId={selectedAnnotationId}
                  activeTool={activeToolMode}
                  activeLabelId={labels[0]?.id || null}
                  onSelectAnnotation={setSelectedAnnotationId}
                  onCreateAnnotation={handleCreateAnnotation}
                  onDeleteAnnotation={handleDeleteAnnotation}
                />
              )
            ) : (
              <div className="p-4 h-full overflow-auto">
                {item && (
                  <TextAnnotator
                    text={
                      (item.metadata as Record<string, unknown>)?.content
                        ? String((item.metadata as Record<string, unknown>).content)
                        : item.filename
                    }
                    annotations={annotations}
                    labels={labels}
                    selectedAnnotationId={selectedAnnotationId}
                    mode={textMode}
                    onSelectAnnotation={setSelectedAnnotationId}
                    onCreateClassification={handleCreateClassification}
                    onCreateSpan={handleCreateSpan}
                    onDeleteAnnotation={handleDeleteAnnotation}
                  />
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Info panel */}
        <div className="w-64 border-l border-gray-200 bg-white overflow-y-auto p-4">
          <h3 className="text-sm font-semibold text-gray-900 mb-3">Annotations</h3>

          {/* Selected annotation details */}
          {selectedAnnotationId &&
            (() => {
              const ann = annotations.find((a) => a.id === selectedAnnotationId)
              if (!ann) return null
              return (
                <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-900">
                      {ann.annotation_type}
                    </span>
                    <button
                      onClick={() => handleDeleteAnnotation(ann.id)}
                      className="p-1 text-gray-400 hover:text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-xs text-gray-500 space-y-1">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: ann.label_color }}
                      />
                      <span>{ann.label_name}</span>
                    </div>
                    {ann.annotation_type === 'bbox' && (
                      <div>
                        x: {Math.round((ann.shape_data as BboxShapeData).x)}, y:{' '}
                        {Math.round((ann.shape_data as BboxShapeData).y)}, w:{' '}
                        {Math.round((ann.shape_data as BboxShapeData).width)}, h:{' '}
                        {Math.round((ann.shape_data as BboxShapeData).height)}
                      </div>
                    )}
                    {ann.annotation_type === 'polygon' && (
                      <div>
                        {(ann.shape_data as PolygonShapeData).points.length} points
                      </div>
                    )}
                  </div>
                  <div className="mt-3">
                    <label className="text-xs text-gray-500 mb-1 block">Change label:</label>
                    <select
                      value={ann.label_id}
                      onChange={(e) => {
                        const newLabelId = Number(e.target.value)
                        const newLabel = labels.find((l) => l.id === newLabelId)
                        if (newLabel) {
                          setAnnotations(
                            annotations.map((a) =>
                              a.id === ann.id
                                ? {
                                    ...a,
                                    label_id: newLabelId,
                                    label_name: newLabel.name,
                                    label_color: newLabel.color,
                                  }
                                : a
                            )
                          )
                          scheduleAutoSave()
                        }
                      }}
                      className="w-full text-xs border border-gray-200 rounded px-2 py-1"
                    >
                      {labels.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )
            })()}

          {/* Annotation list */}
          <div className="space-y-1">
            {annotations.map((ann) => (
              <div
                key={ann.id}
                onClick={() => setSelectedAnnotationId(ann.id)}
                className={`flex items-center gap-2 p-2 rounded cursor-pointer text-sm ${
                  selectedAnnotationId === ann.id
                    ? 'bg-blue-50 ring-1 ring-blue-300'
                    : 'hover:bg-gray-50'
                }`}
              >
                <div
                  className="w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: ann.label_color }}
                />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium truncate">{ann.label_name}</div>
                  <div className="text-xs text-gray-400">{ann.annotation_type}</div>
                </div>
              </div>
            ))}
            {annotations.length === 0 && (
              <p className="text-xs text-gray-400 text-center py-4">No annotations yet</p>
            )}
          </div>

          <div className="mt-4 text-xs text-gray-400 text-center">
            {annotations.length} annotation{annotations.length !== 1 ? 's' : ''}
          </div>
        </div>
      </div>
    </div>
  )
}
