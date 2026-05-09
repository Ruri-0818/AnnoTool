import { useState, useRef } from 'react'
import type { Annotation, Label, TextClassificationShapeData, TextSpanShapeData } from '../types'

interface TextAnnotatorProps {
  text: string
  annotations: Annotation[]
  labels: Label[]
  selectedAnnotationId: number | null
  mode: 'classification' | 'span'
  onSelectAnnotation: (id: number | null) => void
  onCreateClassification: (labelId: number) => void
  onCreateSpan: (start: number, end: number, labelId: number) => void
  onDeleteAnnotation: (id: number) => void
}

export default function TextAnnotator({
  text,
  annotations,
  labels,
  selectedAnnotationId,
  mode,
  onSelectAnnotation,
  onCreateClassification,
  onCreateSpan,
}: TextAnnotatorProps) {
  const textRef = useRef<HTMLDivElement>(null)
  const [selectedRange, setSelectedRange] = useState<{ start: number; end: number } | null>(null)

  const handleMouseUp = () => {
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed || !textRef.current) return

    const range = selection.getRangeAt(0)
    // Calculate offsets relative to the text content
    const preCaretRange = range.cloneRange()
    preCaretRange.selectNodeContents(textRef.current)
    preCaretRange.setEnd(range.startContainer, range.startOffset)
    const start = preCaretRange.toString().length
    const end = start + range.toString().length

    if (end > start) {
      setSelectedRange({ start, end })
    }
  }

  const handleClassify = (labelId: number) => {
    onCreateClassification(labelId)
  }

  const handleSpanLabel = (labelId: number) => {
    if (!selectedRange) return
    onCreateSpan(selectedRange.start, selectedRange.end, labelId)
    setSelectedRange(null)
    window.getSelection()?.removeAllRanges()
  }

  // Build highlighted text segments
  const buildTextSegments = () => {
    type Segment = { text: string; start: number; end: number; annotations: Annotation[] }

    // Get all span annotations
    const spanAnnotations = annotations.filter(
      (a) => a.annotation_type === 'text_span'
    )

    // Create events
    type Event = { pos: number; type: 'start' | 'end'; annotation: Annotation }
    const events: Event[] = []
    for (const ann of spanAnnotations) {
      const d = ann.shape_data as TextSpanShapeData
      for (const span of d.spans) {
        events.push({ pos: span.start, type: 'start', annotation: ann })
        events.push({ pos: span.end, type: 'end', annotation: ann })
      }
    }
    events.sort((a, b) => a.pos - b.pos || (a.type === 'end' ? -1 : 1))

    const segments: Segment[] = []
    let lastPos = 0
    const active = new Set<number>()

    for (const event of events) {
      if (event.pos > lastPos) {
        segments.push({
          text: text.slice(lastPos, event.pos),
          start: lastPos,
          end: event.pos,
          annotations: spanAnnotations.filter((a) => active.has(a.id)),
        })
        lastPos = event.pos
      }
      if (event.type === 'start') active.add(event.annotation.id)
      else active.delete(event.annotation.id)
    }

    if (lastPos < text.length) {
      segments.push({
        text: text.slice(lastPos),
        start: lastPos,
        end: text.length,
        annotations: [],
      })
    }

    return segments
  }

  const segments = mode === 'span' ? buildTextSegments() : []

  // Classification annotations
  const classAnnotations = annotations.filter(
    (a) => a.annotation_type === 'text_classification'
  )

  return (
    <div className="h-full flex flex-col">
      {/* Classification labels */}
      {mode === 'classification' && (
        <div className="flex flex-wrap gap-2 mb-4">
          {labels.map((label) => (
            <button
              key={label.id}
              onClick={() => handleClassify(label.id)}
              className="px-3 py-1.5 rounded-full text-sm font-medium border-2 hover:opacity-80"
              style={{
                borderColor: label.color,
                color: label.color,
                backgroundColor: label.color + '15',
              }}
            >
              {label.name}
            </button>
          ))}
        </div>
      )}

      {/* Span label buttons (shown when text is selected) */}
      {mode === 'span' && selectedRange && (
        <div className="flex flex-wrap gap-2 mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
          <span className="text-sm text-gray-600 mr-2">
            Selected: "{text.slice(selectedRange.start, selectedRange.end)}"
          </span>
          {labels.map((label) => (
            <button
              key={label.id}
              onClick={() => handleSpanLabel(label.id)}
              className="px-3 py-1 rounded-full text-sm font-medium text-white"
              style={{ backgroundColor: label.color }}
            >
              {label.name}
            </button>
          ))}
          <button
            onClick={() => {
              setSelectedRange(null)
              window.getSelection()?.removeAllRanges()
            }}
            className="px-3 py-1 text-sm text-gray-500 hover:text-gray-700"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Text display */}
      <div
        ref={textRef}
        className="flex-1 p-4 text-sm leading-relaxed text-gray-800 whitespace-pre-wrap select-text overflow-auto bg-white rounded-lg border border-gray-200"
        onMouseUp={handleMouseUp}
      >
        {mode === 'span' && segments.length > 0
          ? segments.map((seg, i) => {
              const isHighlighted = seg.annotations.length > 0
              const annId = seg.annotations[0]?.id
              const isSelected = annId === selectedAnnotationId
              const color = seg.annotations[0]?.label_color || '#3B82F6'
              const labelName = seg.annotations[0]?.label_name

              return (
                <span
                  key={i}
                  className={isHighlighted ? 'relative cursor-pointer' : ''}
                  style={
                    isHighlighted
                      ? {
                          backgroundColor: color + '30',
                          borderBottom: `2px solid ${color}`,
                        }
                      : undefined
                  }
                  onClick={() => {
                    if (isHighlighted && annId) onSelectAnnotation(annId)
                  }}
                >
                  {seg.text}
                  {isHighlighted && isSelected && labelName && (
                    <span
                      className="absolute -top-5 left-0 text-xs px-1.5 py-0.5 text-white rounded whitespace-nowrap"
                      style={{ backgroundColor: color }}
                    >
                      {labelName}
                    </span>
                  )}
                </span>
              )
            })
          : text}
      </div>

      {/* Classification list */}
      {mode === 'classification' && classAnnotations.length > 0 && (
        <div className="mt-3 space-y-1">
          <div className="text-xs font-medium text-gray-500">Classifications:</div>
          {classAnnotations.map((ann) => (
            <div
              key={ann.id}
              className={`flex items-center gap-2 p-2 rounded cursor-pointer ${
                selectedAnnotationId === ann.id ? 'bg-blue-50 ring-1 ring-blue-300' : 'bg-gray-50'
              }`}
              onClick={() => onSelectAnnotation(ann.id)}
            >
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: ann.label_color }}
              />
              <span className="text-sm">{ann.label_name}</span>
            </div>
          ))}
        </div>
      )}

      {/* Span annotations list */}
      {mode === 'span' &&
        annotations.filter((a) => a.annotation_type === 'text_span').length > 0 && (
          <div className="mt-3 space-y-1">
            <div className="text-xs font-medium text-gray-500">Span Annotations:</div>
            {annotations
              .filter((a) => a.annotation_type === 'text_span')
              .map((ann) => {
                const d = ann.shape_data as TextSpanShapeData
                return (
                  <div
                    key={ann.id}
                    className={`flex items-center gap-2 p-2 rounded cursor-pointer ${
                      selectedAnnotationId === ann.id
                        ? 'bg-blue-50 ring-1 ring-blue-300'
                        : 'bg-gray-50'
                    }`}
                    onClick={() => onSelectAnnotation(ann.id)}
                  >
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: ann.label_color }}
                    />
                    <span className="text-sm">
                      {d.spans.map((s) => `"${s.text}"`).join(', ')}
                    </span>
                  </div>
                )
              })}
          </div>
        )}
    </div>
  )
}
