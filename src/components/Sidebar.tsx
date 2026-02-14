import React, { useState, useEffect } from 'react'
import { Plus, Edit3, Trash2, AlignLeft, AlignCenter, AlignRight } from 'lucide-react'
import type { SlideData, TextOverlay, Rect } from '../types'

interface Props {
  activeSlide: SlideData | undefined
  selection: Rect | null
  selectedOverlayId: string | null
  onApplyOverlay: (overlay: TextOverlay) => void
  onUpdateOverlays: (overlays: TextOverlay[]) => void
}

interface FormState {
  newText: string
  fontSize: number
  fontFamily: string
  fontWeight: string
  fontColor: string
  backgroundColor: string
  hAlign: 'left' | 'center' | 'right'
  vAlign: 'top' | 'middle' | 'bottom'
  letterSpacing: number
}

const DEFAULT_FORM: FormState = {
  newText: '',
  fontSize: 24,
  fontFamily: 'Arial',
  fontWeight: 'normal',
  fontColor: '#ffffff',
  backgroundColor: '#000000',
  hAlign: 'left',
  vAlign: 'top',
  letterSpacing: 0,
}

function hexOnly(color: string): string {
  return color.length > 7 ? color.slice(0, 7) : color
}

function alphaFrom(color: string): number {
  if (color.length === 9) return parseInt(color.slice(7, 9), 16) / 255
  if (color.length === 7) return 1
  return 1
}

function applyAlpha(hex6: string, alpha: number): string {
  const a = Math.round(alpha * 255).toString(16).padStart(2, '0')
  return `${hex6}${a}`
}

const Sidebar: React.FC<Props> = ({
  activeSlide,
  selection,
  selectedOverlayId,
  onApplyOverlay,
  onUpdateOverlays,
}) => {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM)
  const [bgAlpha, setBgAlpha] = useState(0.6)

  useEffect(() => {
    if (selectedOverlayId && activeSlide) {
      const ov = activeSlide.overlays.find((o) => o.id === selectedOverlayId)
      if (!ov) return
      setBgAlpha(alphaFrom(ov.backgroundColor))
      setForm({
        newText: ov.newText,
        fontSize: ov.fontSize,
        fontFamily: ov.fontFamily,
        fontWeight: ov.fontWeight,
        fontColor: ov.fontColor,
        backgroundColor: hexOnly(ov.backgroundColor),
        hAlign: ov.hAlign ?? 'left',
        vAlign: ov.vAlign ?? 'top',
        letterSpacing: ov.letterSpacing ?? 0,
      })
    } else if (selection) {
      setForm(DEFAULT_FORM)
      setBgAlpha(0.6)
    }
  }, [selectedOverlayId, activeSlide, selection])

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleAdd = () => {
    if (!selection) return
    const overlay: TextOverlay = {
      id: crypto.randomUUID(),
      rect: selection,
      newText: form.newText,
      fontSize: form.fontSize,
      fontFamily: form.fontFamily,
      fontWeight: form.fontWeight,
      fontColor: form.fontColor,
      backgroundColor: applyAlpha(form.backgroundColor, bgAlpha),
      hAlign: form.hAlign,
      vAlign: form.vAlign,
      letterSpacing: form.letterSpacing,
    }
    onApplyOverlay(overlay)
    setForm(DEFAULT_FORM)
  }

  const handleUpdate = () => {
    if (!selectedOverlayId || !activeSlide) return
    const updated = activeSlide.overlays.map((ov) =>
      ov.id !== selectedOverlayId ? ov : {
        ...ov,
        newText: form.newText,
        fontSize: form.fontSize,
        fontFamily: form.fontFamily,
        fontWeight: form.fontWeight,
        fontColor: form.fontColor,
        backgroundColor: applyAlpha(form.backgroundColor, bgAlpha),
        hAlign: form.hAlign,
        vAlign: form.vAlign,
        letterSpacing: form.letterSpacing,
      }
    )
    onUpdateOverlays(updated)
  }

  const handleDelete = () => {
    if (!selectedOverlayId || !activeSlide) return
    onUpdateOverlays(activeSlide.overlays.filter((ov) => ov.id !== selectedOverlayId))
  }

  const isAddMode = !!selection && !selectedOverlayId
  const isEditMode = !!selectedOverlayId
  const isIdle = !isAddMode && !isEditMode

  const inputClass = "w-full bg-slate-700 text-white rounded-lg p-2 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 border border-slate-600"
  const labelClass = "block text-xs text-slate-400 mb-1"

  return (
    <div className="w-72 h-full bg-[#1e293b] border-l border-slate-800 flex flex-col">
      <div className="p-4 border-b border-slate-800 shrink-0">
        <h2 className="text-white font-bold text-sm tracking-tight">텍스트 편집</h2>
        <p className="text-slate-500 text-xs mt-1">
          {isAddMode && '새 텍스트 오버레이 설정'}
          {isEditMode && '선택된 오버레이 편집'}
          {isIdle && '슬라이드를 드래그하여 영역 선택'}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {isIdle && (
          <div className="text-center text-slate-600 mt-10">
            <Edit3 className="mx-auto mb-3 opacity-30" size={36} />
            <p className="text-sm leading-relaxed">슬라이드 위에서 드래그하여<br />텍스트 영역을 선택하세요</p>
          </div>
        )}

        {(isAddMode || isEditMode) && (
          <div className="space-y-3">
            {/* 텍스트 */}
            <div>
              <label className={labelClass}>텍스트</label>
              <textarea
                className={`${inputClass} resize-none`}
                rows={3}
                value={form.newText}
                onChange={(e) => update('newText', e.target.value)}
                placeholder="텍스트를 입력하세요..."
              />
            </div>

            {/* 폰트 크기 / 자간 */}
            <div className="flex gap-2">
              <div className="flex-1">
                <label className={labelClass}>폰트 크기</label>
                <input
                  type="number"
                  className={inputClass}
                  value={form.fontSize}
                  min={6}
                  max={300}
                  onChange={(e) => update('fontSize', Number(e.target.value))}
                />
              </div>
              <div className="flex-1">
                <label className={labelClass}>자간 (em)</label>
                <input
                  type="number"
                  className={inputClass}
                  value={form.letterSpacing}
                  step={0.01}
                  min={-0.1}
                  max={1}
                  onChange={(e) => update('letterSpacing', Number(e.target.value))}
                />
              </div>
            </div>

            {/* 폰트 패밀리 */}
            <div>
              <label className={labelClass}>폰트</label>
              <select
                className={inputClass}
                value={form.fontFamily}
                onChange={(e) => update('fontFamily', e.target.value)}
              >
                <option value="Arial">Arial</option>
                <option value="Helvetica">Helvetica</option>
                <option value="Times New Roman">Times New Roman</option>
                <option value="Courier New">Courier New</option>
                <option value="Georgia">Georgia</option>
                <option value="Verdana">Verdana</option>
              </select>
            </div>

            {/* 폰트 굵기 */}
            <div>
              <label className={labelClass}>굵기</label>
              <select
                className={inputClass}
                value={form.fontWeight}
                onChange={(e) => update('fontWeight', e.target.value)}
              >
                <option value="normal">보통</option>
                <option value="bold">굵게</option>
              </select>
            </div>

            {/* 색상 */}
            <div className="flex gap-2">
              <div className="flex-1">
                <label className={labelClass}>글자 색상</label>
                <input
                  type="color"
                  className="w-full h-9 bg-slate-700 rounded-lg cursor-pointer border border-slate-600"
                  value={form.fontColor}
                  onChange={(e) => update('fontColor', e.target.value)}
                />
              </div>
              <div className="flex-1">
                <label className={labelClass}>배경 색상</label>
                <input
                  type="color"
                  className="w-full h-9 bg-slate-700 rounded-lg cursor-pointer border border-slate-600"
                  value={form.backgroundColor}
                  onChange={(e) => update('backgroundColor', e.target.value)}
                />
              </div>
            </div>

            {/* 배경 투명도 */}
            <div>
              <label className={labelClass}>배경 투명도: {Math.round(bgAlpha * 100)}%</label>
              <input
                type="range"
                className="w-full accent-blue-500"
                min={0}
                max={1}
                step={0.01}
                value={bgAlpha}
                onChange={(e) => setBgAlpha(Number(e.target.value))}
              />
            </div>

            {/* 가로 정렬 */}
            <div>
              <label className={labelClass}>가로 정렬</label>
              <div className="flex gap-1">
                {(['left', 'center', 'right'] as const).map((align) => (
                  <button
                    key={align}
                    onClick={() => update('hAlign', align)}
                    className={`flex-1 p-2 rounded-lg flex items-center justify-center transition-colors ${
                      form.hAlign === align ? 'bg-blue-600 text-white' : 'bg-slate-700 hover:bg-slate-600 text-slate-300'
                    }`}
                  >
                    {align === 'left' && <AlignLeft size={16} />}
                    {align === 'center' && <AlignCenter size={16} />}
                    {align === 'right' && <AlignRight size={16} />}
                  </button>
                ))}
              </div>
            </div>

            {/* 세로 정렬 */}
            <div>
              <label className={labelClass}>세로 정렬</label>
              <div className="flex gap-1">
                {(['top', 'middle', 'bottom'] as const).map((align) => (
                  <button
                    key={align}
                    onClick={() => update('vAlign', align)}
                    className={`flex-1 py-1.5 rounded-lg text-xs transition-colors ${
                      form.vAlign === align ? 'bg-blue-600 text-white' : 'bg-slate-700 hover:bg-slate-600 text-slate-300'
                    }`}
                  >
                    {align === 'top' ? '위' : align === 'middle' ? '가운데' : '아래'}
                  </button>
                ))}
              </div>
            </div>

            {/* 액션 버튼 */}
            <div className="flex gap-2 pt-1">
              {isAddMode && (
                <button
                  onClick={handleAdd}
                  disabled={!form.newText.trim()}
                  className="flex-1 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg px-3 py-2 text-sm font-bold transition-colors"
                >
                  <Plus size={16} />
                  추가
                </button>
              )}

              {isEditMode && (
                <>
                  <button
                    onClick={handleUpdate}
                    className="flex-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg px-3 py-2 text-sm font-bold transition-colors"
                  >
                    저장
                  </button>
                  <button
                    onClick={handleDelete}
                    className="p-2 bg-red-800 hover:bg-red-700 text-white rounded-lg transition-colors"
                    title="삭제"
                  >
                    <Trash2 size={16} />
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Sidebar
