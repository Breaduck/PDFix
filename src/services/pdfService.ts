import * as pdfjsLib from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { jsPDF } from 'jspdf'
import type { SlideData, TextOverlay } from '../types'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

const RENDER_SCALE = 2.0

export async function convertPdfToImages(file: File): Promise<SlideData[]> {
  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  const slides: SlideData[] = []

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum)
    const viewport = page.getViewport({ scale: RENDER_SCALE })

    const canvas = document.createElement('canvas')
    canvas.width = Math.floor(viewport.width)
    canvas.height = Math.floor(viewport.height)

    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Cannot get 2D context')

    await page.render({ canvasContext: ctx, viewport }).promise

    slides.push({
      index: pageNum - 1,
      dataUrl: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height,
      overlays: [],
    })
  }

  return slides
}

export function downloadAsPdf(slides: SlideData[], filename: string): void {
  if (slides.length === 0) return

  const firstSlide = slides[0]
  const orientation = firstSlide.width >= firstSlide.height ? 'landscape' : 'portrait'

  const doc = new jsPDF({
    orientation,
    unit: 'px',
    format: [firstSlide.width, firstSlide.height],
    hotfixes: ['px_scaling'],
  })

  slides.forEach((slide, i) => {
    const { dataUrl, width, height, overlays } = slide

    if (i > 0) {
      doc.addPage([width, height], width >= height ? 'landscape' : 'portrait')
    }

    doc.addImage(dataUrl, 'PNG', 0, 0, width, height)
    overlays.forEach((ov) => renderOverlayToPdf(doc, ov))
  })

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`)
}

function renderOverlayToPdf(doc: jsPDF, overlay: TextOverlay): void {
  const { rect, newText, fontSize, fontFamily, fontWeight, fontColor, backgroundColor, hAlign, vAlign, letterSpacing } = overlay

  if (backgroundColor && backgroundColor !== 'transparent') {
    doc.setFillColor(backgroundColor)
    doc.rect(rect.x, rect.y, rect.width, rect.height, 'F')
  }

  const jsPdfFont = mapFontFamily(fontFamily)
  const jsPdfStyle = fontWeight === 'bold' || fontWeight === '700' ? 'bold' : 'normal'
  doc.setFont(jsPdfFont, jsPdfStyle)
  doc.setFontSize(fontSize)
  doc.setTextColor(fontColor)

  const textAlign = hAlign ?? 'left'
  let textX: number
  if (textAlign === 'center') {
    textX = rect.x + rect.width / 2
  } else if (textAlign === 'right') {
    textX = rect.x + rect.width
  } else {
    textX = rect.x
  }

  const lineHeight = fontSize * 1.2
  const lines = doc.splitTextToSize(newText, rect.width) as string[]
  const totalTextHeight = lines.length * lineHeight

  let textY: number
  if (vAlign === 'middle') {
    textY = rect.y + (rect.height - totalTextHeight) / 2 + fontSize
  } else if (vAlign === 'bottom') {
    textY = rect.y + rect.height - totalTextHeight + fontSize
  } else {
    textY = rect.y + fontSize
  }

  doc.text(lines, textX, textY, {
    align: textAlign,
    charSpace: letterSpacing ? letterSpacing * fontSize : 0,
  })
}

function mapFontFamily(family: string): string {
  const lower = family.toLowerCase()
  if (lower.includes('times') || lower.includes('serif')) return 'times'
  if (lower.includes('courier') || lower.includes('mono')) return 'courier'
  return 'helvetica'
}
