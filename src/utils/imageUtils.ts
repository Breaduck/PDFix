import type { Rect } from '../types'

/**
 * 이미지의 특정 영역에서 평균 배경색을 추출합니다.
 * 밝기를 기준으로 텍스트 색상(흰색/검정)도 추천합니다.
 */
export async function sampleBackgroundColor(
  dataUrl: string,
  rect: Rect,
  _imgWidth: number,
  _imgHeight: number
): Promise<{ bgColor: string; textColor: string }> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      // 샘플링은 작은 크기로 충분
      const sampleW = Math.min(Math.floor(rect.width), 100)
      const sampleH = Math.min(Math.floor(rect.height), 100)
      canvas.width = sampleW
      canvas.height = sampleH

      const ctx = canvas.getContext('2d')!
      // 선택 영역만 그리기
      ctx.drawImage(
        img,
        rect.x, rect.y, rect.width, rect.height,
        0, 0, sampleW, sampleH
      )

      const data = ctx.getImageData(0, 0, sampleW, sampleH).data
      let r = 0, g = 0, b = 0, count = 0

      // 픽셀 평균값 계산 (가장자리 제외하고 중앙 부분만)
      const margin = Math.floor(Math.min(sampleW, sampleH) * 0.1)
      for (let y = margin; y < sampleH - margin; y++) {
        for (let x = margin; x < sampleW - margin; x++) {
          const i = (y * sampleW + x) * 4
          r += data[i]
          g += data[i + 1]
          b += data[i + 2]
          count++
        }
      }

      if (count === 0) {
        resolve({ bgColor: '#000000', textColor: '#ffffff' })
        return
      }

      r = Math.round(r / count)
      g = Math.round(g / count)
      b = Math.round(b / count)

      const toHex = (n: number) => n.toString(16).padStart(2, '0')
      const bgColor = `#${toHex(r)}${toHex(g)}${toHex(b)}`

      // 밝기 계산 (YIQ 공식)
      const brightness = (r * 299 + g * 587 + b * 114) / 1000
      const textColor = brightness > 128 ? '#000000' : '#ffffff'

      resolve({ bgColor, textColor })
    }
    img.onerror = () => resolve({ bgColor: '#000000', textColor: '#ffffff' })
    img.src = dataUrl
  })
}

/**
 * 이미지의 특정 영역을 크롭하여 base64 dataUrl로 반환합니다. (OCR용)
 */
export async function cropImageRegion(
  dataUrl: string,
  rect: Rect
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = Math.floor(rect.width)
      canvas.height = Math.floor(rect.height)
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, rect.x, rect.y, rect.width, rect.height, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = reject
    img.src = dataUrl
  })
}

/** Tesseract.js CDN URL */
const TESSERACT_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.esm.min.js'
const TESSERACT_WORKER = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/worker.min.js'
const TESSERACT_LANG = 'https://tessdata.projectnaptha.com/4.0.0'
const TESSERACT_CORE = 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5/tesseract-core-simd-lstm.wasm.js'

// Tesseract 모듈 캐시
let tesseractModule: { createWorker: (...args: unknown[]) => Promise<TesseractWorker> } | null = null

interface TesseractWorker {
  recognize: (img: string) => Promise<{ data: { text: string } }>
  terminate: () => Promise<void>
}

/**
 * 크롭된 이미지에서 OCR로 텍스트를 추출합니다.
 * Tesseract.js를 CDN에서 동적으로 로드합니다.
 */
export async function runOcr(croppedDataUrl: string, onResult: (text: string) => void): Promise<void> {
  if (!tesseractModule) {
    // script 태그로 CDN 로드 후 ESM import
    tesseractModule = await loadTesseractFromCdn()
  }

  const worker = await tesseractModule.createWorker(['kor', 'eng'], 1, {
    workerPath: TESSERACT_WORKER,
    langPath: TESSERACT_LANG,
    corePath: TESSERACT_CORE,
  } as unknown as never)

  const { data: { text } } = await worker.recognize(croppedDataUrl)
  await worker.terminate()
  onResult(text.trim())
}

async function loadTesseractFromCdn(): Promise<{ createWorker: (...args: unknown[]) => Promise<TesseractWorker> }> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.type = 'module'
    // import 키워드를 문자열 조합으로 처리하여 Rollup 정적 분석 방지
    const kw = ['imp', 'ort'].join('')
    script.textContent = [
      `${kw} { createWorker } from '${TESSERACT_CDN}';`,
      `window.__tesseractCreateWorker = createWorker;`,
      `window.dispatchEvent(new Event('tesseract-loaded'));`,
    ].join('\n')
    window.addEventListener('tesseract-loaded', () => {
      const cw = (window as unknown as Record<string, unknown>)['__tesseractCreateWorker']
      if (cw) {
        resolve({ createWorker: cw as (...args: unknown[]) => Promise<TesseractWorker> })
      } else {
        reject(new Error('Tesseract load failed'))
      }
    }, { once: true })
    script.onerror = reject
    document.head.appendChild(script)
  })
}
