export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface TextOverlay {
  id: string
  rect: Rect
  newText: string
  fontSize: number
  fontFamily: string
  fontWeight: string
  fontColor: string
  backgroundColor: string
  hAlign?: 'left' | 'center' | 'right'
  vAlign?: 'top' | 'middle' | 'bottom'
  letterSpacing?: number
}

export interface SlideData {
  index: number
  dataUrl: string
  width: number
  height: number
  overlays: TextOverlay[]
}
