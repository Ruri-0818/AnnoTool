import { useRef, useEffect, useState, useCallback } from 'react'
import type { Annotation, Label, BboxShapeData, PolygonShapeData } from '../types'

interface ImageAnnotatorProps {
  imageUrl: string
  annotations: Annotation[]
  labels: Label[]
  selectedAnnotationId: number | null
  activeTool: 'bbox' | 'polygon' | null
  activeLabelId: number | null
  onSelectAnnotation: (id: number | null) => void
  onCreateAnnotation: (
    type: 'bbox' | 'polygon',
    shapeData: BboxShapeData | PolygonShapeData
  ) => void
  onDeleteAnnotation: (id: number) => void
}

export default function ImageAnnotator({
  imageUrl,
  annotations,
  labels,
  selectedAnnotationId,
  activeTool,
  activeLabelId,
  onSelectAnnotation,
  onCreateAnnotation,
}: ImageAnnotatorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)

  // Viewport state
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 })
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 600 })

  // Drawing state
  const [isDrawing, setIsDrawing] = useState(false)
  const [drawStart, setDrawStart] = useState<[number, number] | null>(null)
  const [drawCurrent, setDrawCurrent] = useState<[number, number] | null>(null)
  const [polygonPoints, setPolygonPoints] = useState<[number, number][]>([])

  // Pan state
  const [isPanning, setIsPanning] = useState(false)
  const [panStart, setPanStart] = useState<{ x: number; y: number; panX: number; panY: number } | null>(null)

  // Load image
  useEffect(() => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      imageRef.current = img
      setImageSize({ width: img.width, height: img.height })
      // Fit image in canvas
      const container = containerRef.current
      if (container) {
        const cw = container.clientWidth
        const ch = container.clientHeight
        setCanvasSize({ width: cw, height: ch })
        const scaleX = cw / img.width
        const scaleY = ch / img.height
        const fitZoom = Math.min(scaleX, scaleY, 1)
        setZoom(fitZoom)
        setPan({
          x: (cw - img.width * fitZoom) / 2,
          y: (ch - img.height * fitZoom) / 2,
        })
      }
    }
    img.src = imageUrl
  }, [imageUrl])

  // Resize observer
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) {
        const cw = entry.contentRect.width
        const ch = entry.contentRect.height
        setCanvasSize({ width: cw, height: ch })
        if (imageRef.current) {
          const img = imageRef.current
          const scaleX = cw / img.width
          const scaleY = ch / img.height
          const fitZoom = Math.min(scaleX, scaleY, 1)
          setZoom(fitZoom)
          setPan({
            x: (cw - img.width * fitZoom) / 2,
            y: (ch - img.height * fitZoom) / 2,
          })
        }
      }
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  // Convert canvas coords to image coords
  const canvasToImage = useCallback(
    (cx: number, cy: number): [number, number] => {
      return [(cx - pan.x) / zoom, (cy - pan.y) / zoom]
    },
    [pan, zoom]
  )

  // Convert image coords to canvas coords
  const imageToCanvas = useCallback(
    (ix: number, iy: number): [number, number] => {
      return [ix * zoom + pan.x, iy * zoom + pan.y]
    },
    [pan, zoom]
  )

  // Draw everything
  useEffect(() => {
    const canvas = canvasRef.current
    const img = imageRef.current
    if (!canvas || !img) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    canvas.width = canvasSize.width
    canvas.height = canvasSize.height

    // Clear
    ctx.fillStyle = '#f9fafb'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    // Draw image
    ctx.save()
    ctx.translate(pan.x, pan.y)
    ctx.scale(zoom, zoom)
    ctx.drawImage(img, 0, 0)
    ctx.restore()

    // Draw existing annotations
    for (const ann of annotations) {
      const isSelected = ann.id === selectedAnnotationId
      const labelColor = ann.label_color || '#3B82F6'

      if (ann.annotation_type === 'bbox') {
        const d = ann.shape_data as BboxShapeData
        const [cx, cy] = imageToCanvas(d.x, d.y)
        const w = d.width * zoom
        const h = d.height * zoom

        ctx.strokeStyle = labelColor
        ctx.lineWidth = isSelected ? 3 : 2
        ctx.setLineDash(isSelected ? [] : [])
        ctx.strokeRect(cx, cy, w, h)

        // Semi-transparent fill
        ctx.fillStyle = labelColor + '20'
        ctx.fillRect(cx, cy, w, h)

        // Label
        ctx.fillStyle = labelColor
        const label = ann.label_name || 'unknown'
        const textWidth = ctx.measureText(label).width
        ctx.fillRect(cx, cy - 20, textWidth + 8, 20)
        ctx.fillStyle = '#fff'
        ctx.font = '12px sans-serif'
        ctx.fillText(label, cx + 4, cy - 6)

        // Selection handles
        if (isSelected) {
          const handles = [
            [cx, cy],
            [cx + w, cy],
            [cx, cy + h],
            [cx + w, cy + h],
          ]
          for (const [hx, hy] of handles) {
            ctx.fillStyle = '#fff'
            ctx.strokeStyle = labelColor
            ctx.lineWidth = 2
            ctx.fillRect(hx - 4, hy - 4, 8, 8)
            ctx.strokeRect(hx - 4, hy - 4, 8, 8)
          }
        }
      } else if (ann.annotation_type === 'polygon') {
        const d = ann.shape_data as PolygonShapeData
        const points = d.points.map((p) => imageToCanvas(p[0], p[1]))

        ctx.strokeStyle = labelColor
        ctx.lineWidth = isSelected ? 3 : 2
        ctx.fillStyle = labelColor + '20'
        ctx.beginPath()
        points.forEach(([px, py], i) => {
          if (i === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        })
        ctx.closePath()
        ctx.fill()
        ctx.stroke()

        // Label at first point
        if (points.length > 0) {
          const [lx, ly] = points[0]
          ctx.fillStyle = labelColor
          const label = ann.label_name || 'unknown'
          const textWidth = ctx.measureText(label).width
          ctx.fillRect(lx, ly - 20, textWidth + 8, 20)
          ctx.fillStyle = '#fff'
          ctx.font = '12px sans-serif'
          ctx.fillText(label, lx + 4, ly - 6)
        }

        // Draw vertices if selected
        if (isSelected) {
          for (const [px, py] of points) {
            ctx.fillStyle = '#fff'
            ctx.strokeStyle = labelColor
            ctx.lineWidth = 2
            ctx.beginPath()
            ctx.arc(px, py, 5, 0, Math.PI * 2)
            ctx.fill()
            ctx.stroke()
          }
        }
      }
    }

    // Draw current bbox being drawn
    if (isDrawing && activeTool === 'bbox' && drawStart && drawCurrent) {
      const [sx, sy] = imageToCanvas(drawStart[0], drawStart[1])
      const [ex, ey] = imageToCanvas(drawCurrent[0], drawCurrent[1])
      ctx.strokeStyle = '#3B82F6'
      ctx.lineWidth = 2
      ctx.setLineDash([5, 5])
      ctx.strokeRect(sx, sy, ex - sx, ey - sy)
      ctx.setLineDash([])
      ctx.fillStyle = '#3B82F620'
      ctx.fillRect(sx, sy, ex - sx, ey - sy)
    }

    // Draw current polygon being drawn
    if (activeTool === 'polygon' && polygonPoints.length > 0) {
      const canvasPoints = polygonPoints.map((p) => imageToCanvas(p[0], p[1]))
      ctx.strokeStyle = '#3B82F6'
      ctx.lineWidth = 2
      ctx.setLineDash([5, 5])
      ctx.beginPath()
      canvasPoints.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      })
      ctx.stroke()
      ctx.setLineDash([])

      // Draw points
      for (const [px, py] of canvasPoints) {
        ctx.fillStyle = '#3B82F6'
        ctx.beginPath()
        ctx.arc(px, py, 4, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }, [
    canvasSize,
    zoom,
    pan,
    annotations,
    selectedAnnotationId,
    isDrawing,
    drawStart,
    drawCurrent,
    activeTool,
    polygonPoints,
    imageToCanvas,
  ])

  // Mouse handlers
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button === 1 || (e.button === 0 && e.altKey)) {
        // Middle click or alt+click for panning
        setIsPanning(true)
        setPanStart({ x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y })
        return
      }

      if (e.button === 2) return

      const rect = canvasRef.current?.getBoundingClientRect()
      if (!rect) return
      const cx = e.clientX - rect.left
      const cy = e.clientY - rect.top
      const [ix, iy] = canvasToImage(cx, cy)

      if (activeTool === 'bbox') {
        setIsDrawing(true)
        setDrawStart([ix, iy])
        setDrawCurrent([ix, iy])
      } else if (activeTool === 'polygon') {
        // Add point to polygon
        setPolygonPoints((prev) => [...prev, [ix, iy]])
      } else {
        // Try to select an annotation
        let found: number | null = null
        for (const ann of [...annotations].reverse()) {
          if (ann.annotation_type === 'bbox') {
            const d = ann.shape_data as BboxShapeData
            if (ix >= d.x && ix <= d.x + d.width && iy >= d.y && iy <= d.y + d.height) {
              found = ann.id
              break
            }
          } else if (ann.annotation_type === 'polygon') {
            const d = ann.shape_data as PolygonShapeData
            if (pointInPolygon([ix, iy], d.points)) {
              found = ann.id
              break
            }
          }
        }
        onSelectAnnotation(found)
      }
    },
    [activeTool, canvasToImage, annotations, pan, onSelectAnnotation]
  )

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (isPanning && panStart) {
        const dx = e.clientX - panStart.x
        const dy = e.clientY - panStart.y
        setPan({ x: panStart.panX + dx, y: panStart.panY + dy })
        return
      }

      if (isDrawing && drawStart) {
        const rect = canvasRef.current?.getBoundingClientRect()
        if (!rect) return
        const cx = e.clientX - rect.left
        const cy = e.clientY - rect.top
        const [ix, iy] = canvasToImage(cx, cy)
        setDrawCurrent([ix, iy])
      }
    },
    [isDrawing, drawStart, isPanning, panStart, canvasToImage]
  )

  const handleMouseUp = useCallback(
    (e: React.MouseEvent) => {
      if (isPanning) {
        setIsPanning(false)
        setPanStart(null)
        return
      }

      if (isDrawing && drawStart && drawCurrent && activeTool === 'bbox') {
        const x = Math.min(drawStart[0], drawCurrent[0])
        const y = Math.min(drawStart[1], drawCurrent[1])
        const width = Math.abs(drawCurrent[0] - drawStart[0])
        const height = Math.abs(drawCurrent[1] - drawStart[1])

        if (width > 5 && height > 5) {
          onCreateAnnotation('bbox', { x, y, width, height, occluded: false, truncated: false })
        }

        setIsDrawing(false)
        setDrawStart(null)
        setDrawCurrent(null)
      }
    },
    [isDrawing, drawStart, drawCurrent, activeTool, onCreateAnnotation, isPanning]
  )

  const handleDoubleClick = useCallback(() => {
    if (activeTool === 'polygon' && polygonPoints.length >= 3) {
      onCreateAnnotation('polygon', {
        points: polygonPoints,
        occluded: false,
        truncated: false,
      })
      setPolygonPoints([])
    }
  }, [activeTool, polygonPoints, onCreateAnnotation])

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault()
      const delta = e.deltaY > 0 ? 0.9 : 1.1
      const rect = canvasRef.current?.getBoundingClientRect()
      if (!rect) return

      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top

      const newZoom = Math.max(0.1, Math.min(10, zoom * delta))
      const scale = newZoom / zoom

      setPan({
        x: mx - scale * (mx - pan.x),
        y: my - scale * (my - pan.y),
      })
      setZoom(newZoom)
    },
    [zoom, pan]
  )

  return (
    <div ref={containerRef} className="w-full h-full relative overflow-hidden bg-gray-100">
      <canvas
        ref={canvasRef}
        width={canvasSize.width}
        height={canvasSize.height}
        className="absolute inset-0"
        style={{ cursor: activeTool ? 'crosshair' : isPanning ? 'grabbing' : 'default' }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        onContextMenu={(e) => e.preventDefault()}
      />
      {/* Zoom indicator */}
      <div className="absolute bottom-3 left-3 bg-white/90 rounded px-2 py-1 text-xs text-gray-600">
        {Math.round(zoom * 100)}%
      </div>
    </div>
  )
}

function pointInPolygon(point: [number, number], polygon: [number, number][]): boolean {
  const [x, y] = point
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]
    const [xj, yj] = polygon[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside
    }
  }
  return inside
}
