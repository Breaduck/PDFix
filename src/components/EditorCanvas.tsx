import React, { useRef, useState, useCallback, useEffect } from 'react'
import type { SlideData, Rect, TextOverlay } from '../types'

interface Props {
  slide: SlideData
  selectedOverlayId: string | null
  onSelectionChange: (rect: Rect | null) => void
  onOverlaySelect: (id: string | null) => void
  onUpdateOverlays: (overlays: TextOverlay[]) => void
}

interface DragState {
  kind: 'new-selection' | 'move-overlay'
  startX: number
  startY: number
  currentX: number
  currentY: number
  overlayId?: string
  overlayOrigX?: number
  overlayOrigY?: number
}

interface ImageRect {
  left: number
  top: number
  width: number
  height: number
}

const EditorCanvas: React.FC<Props> = ({
  slide,
  selectedOverlayId,
  onSelectionChange,
  onOverlaySelect,
  onUpdateOverlays,
}) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragState | null>(null)
  const [imageRect, setImageRect] = useState<ImageRect | null>(null)
  const [selectionScreenRect, setSelectionScreenRect] = useState<Rect | null>(null)

  const screenToImage = useCallback((sx: number, sy: number) => {
    if (!imageRect) return { x: 0, y: 0 }
    return {
      x: (sx - imageRect.left) * (slide.width / imageRect.width),
      y: (sy - imageRect.top) * (slide.height / imageRect.height),
    }
  }, [imageRect, slide.width, slide.height])

  const imageRectToScreen = useCallback((r: Rect): Rect => {
    if (!imageRect) return r
    return {
      x: imageRect.left + r.x * (imageRect.width / slide.width),
      y: imageRect.top + r.y * (imageRect.height / slide.height),
      width: r.width * (imageRect.width / slide.width),
      height: r.height * (imageRect.height / slide.height),
    }
  }, [imageRect, slide.width, slide.height])

  useEffect(() => {
    const measure = () => {
      const img = containerRef.current?.querySelector('img')
      if (!img) return
      const cr = img.getBoundingClientRect()
      const containerCr = containerRef.current!.getBoundingClientRect()
      setImageRect({
        left: cr.left - containerCr.left,
        top: cr.top - containerCr.top,
        width: cr.width,
        height: cr.height,
      })
    }

    measure()
    const observer = new ResizeObserver(measure)
    if (containerRef.current) observer.observe(containerRef.current)
    return () => observer.disconnect()
  }, [slide.dataUrl])

  const getLocalCoords = (e: React.MouseEvent) => {
    const cr = containerRef.current!.getBoundingClientRect()
    return { x: e.clientX - cr.left, y: e.clientY - cr.top }
  }

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return
    e.preventDefault()
    const { x, y } = getLocalCoords(e)
    dragRef.current = { kind: 'new-selection', startX: x, startY: y, currentX: x, currentY: y }
    onOverlaySelect(null)
    onSelectionChange(null)
    setSelectionScreenRect(null)
  }, [onOverlaySelect, onSelectionChange])

  const handleOverlayMouseDown = useCallback((e: React.MouseEvent, overlay: TextOverlay) => {
    e.stopPropagation()
    e.preventDefault()
    if (e.button !== 0) return
    const { x, y } = getLocalCoords(e)
    dragRef.current = {
      kind: 'move-overlay',
      startX: x,
      startY: y,
      currentX: x,
      currentY: y,
      overlayId: overlay.id,
      overlayOrigX: overlay.rect.x,
      overlayOrigY: overlay.rect.y,
    }
    onOverlaySelect(overlay.id)
    onSelectionChange(null)
    setSelectionScreenRect(null)
  }, [onOverlaySelect, onSelectionChange])

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!dragRef.current || !imageRect) return
    const { x, y } = getLocalCoords(e)
    dragRef.current.currentX = x
    dragRef.current.currentY = y

    if (dragRef.current.kind === 'new-selection') {
      const { startX, startY } = dragRef.current
      setSelectionScreenRect({
        x: Math.min(startX, x),
        y: Math.min(startY, y),
        width: Math.abs(x - startX),
        height: Math.abs(y - startY),
      })
    } else if (dragRef.current.kind === 'move-overlay') {
      const { startX, startY, overlayId, overlayOrigX = 0, overlayOrigY = 0 } = dragRef.current
      const scaleX = slide.width / imageRect.width
      const scaleY = slide.height / imageRect.height
      const imgDeltaX = (x - startX) * scaleX
      const imgDeltaY = (y - startY) * scaleY
      const updated = slide.overlays.map((ov) =>
        ov.id !== overlayId ? ov : { ...ov, rect: { ...ov.rect, x: overlayOrigX + imgDeltaX, y: overlayOrigY + imgDeltaY } }
      )
      onUpdateOverlays(updated)
    }
  }, [imageRect, slide.width, slide.height, slide.overlays, onUpdateOverlays])

  const handleMouseUp = useCallback(() => {
    if (!dragRef.current) return

    if (dragRef.current.kind === 'new-selection') {
      const { startX, startY, currentX, currentY } = dragRef.current
      const MIN_SIZE = 10
      if (Math.abs(currentX - startX) > MIN_SIZE && Math.abs(currentY - startY) > MIN_SIZE) {
        const imgTL = screenToImage(Math.min(startX, currentX), Math.min(startY, currentY))
        const imgBR = screenToImage(Math.max(startX, currentX), Math.max(startY, currentY))
        onSelectionChange({ x: imgTL.x, y: imgTL.y, width: imgBR.x - imgTL.x, height: imgBR.y - imgTL.y })
      } else {
        onSelectionChange(null)
        setSelectionScreenRect(null)
      }
    }

    dragRef.current = null
  }, [screenToImage, onSelectionChange])

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full flex items-center justify-center overflow-hidden bg-slate-950 select-none"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <img
        src={slide.dataUrl}
        alt={`Slide ${slide.index + 1}`}
        className="max-w-full max-h-full object-contain pointer-events-none"
        draggable={false}
      />

      {imageRect && slide.overlays.map((overlay) => {
        const sr = imageRectToScreen(overlay.rect)
        const isSelected = overlay.id === selectedOverlayId
        const screenFontSize = overlay.fontSize * (imageRect.width / slide.width)

        return (
          <div
            key={overlay.id}
            style={{
              position: 'absolute',
              left: sr.x,
              top: sr.y,
              width: sr.width,
              height: sr.height,
              backgroundColor: overlay.backgroundColor,
              border: isSelected ? '2px solid #3b82f6' : '1px dashed rgba(107,114,128,0.6)',
              cursor: 'move',
              display: 'flex',
              alignItems: overlay.vAlign === 'middle' ? 'center' : overlay.vAlign === 'bottom' ? 'flex-end' : 'flex-start',
              justifyContent: overlay.hAlign === 'center' ? 'center' : overlay.hAlign === 'right' ? 'flex-end' : 'flex-start',
              padding: '2px',
              boxSizing: 'border-box',
              overflow: 'hidden',
              boxShadow: isSelected ? '0 0 0 1px #1d4ed8' : 'none',
            }}
            onMouseDown={(e) => handleOverlayMouseDown(e, overlay)}
          >
            <span
              style={{
                color: overlay.fontColor,
                fontSize: `${screenFontSize}px`,
                fontFamily: `${overlay.fontFamily}, sans-serif`,
                fontWeight: overlay.fontWeight,
                letterSpacing: overlay.letterSpacing ? `${overlay.letterSpacing}em` : undefined,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                userSelect: 'none',
                lineHeight: 1.2,
              }}
            >
              {overlay.newText}
            </span>
          </div>
        )
      })}

      {selectionScreenRect && (
        <div
          style={{
            position: 'absolute',
            left: selectionScreenRect.x,
            top: selectionScreenRect.y,
            width: selectionScreenRect.width,
            height: selectionScreenRect.height,
            border: '2px dashed #3b82f6',
            backgroundColor: 'rgba(59,130,246,0.08)',
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  )
}

export default EditorCanvas
