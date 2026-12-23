// 把課表畫成圖片：直接用 canvas 依課表資料繪製（不是截取畫面），再依選擇的比例排進底圖。
// 桌布比例可以選擇置中，或往下放、把上方留給手機鎖定畫面的時鐘。

import type { CourseKind, DayColumn, Period, TimetableBlock } from '@/types'
import { wrapText } from './textWrap'

export type ExportAlign = 'center' | 'lower'

export interface ExportPreset {
  id: string
  label: string
  hint: string
  gridWidth: number // 畫課表時使用的版面寬度（設計單位），越小字越大
  // 以下只有固定比例（桌布）才有：輸出像素，以及留白佔整張圖的比例
  width?: number
  height?: number
  top?: number
  bottom?: number
  side?: number
}

export const exportPresets: ExportPreset[] = [
  { id: 'normal', label: '一般', hint: '課表原本的比例，適合傳到群組或列印', gridWidth: 900 },
  {
    id: 'phone',
    label: '手機桌布',
    hint: '9:19.5，一般直立手機',
    width: 1170,
    height: 2532,
    gridWidth: 430,
    top: 0.25,
    bottom: 0.07,
    side: 0.035,
  },
  {
    id: 'fold',
    label: '摺疊機（展開）',
    hint: '約 5:6，Galaxy Z Fold 這類大摺疊的內螢幕',
    width: 1812,
    height: 2176,
    gridWidth: 620,
    top: 0.16,
    bottom: 0.06,
    side: 0.035,
  },
  {
    id: 'cover',
    label: '摺疊機（外螢幕）',
    hint: '約 9:22，小摺疊展開或大摺疊的外螢幕',
    width: 1080,
    height: 2640,
    gridWidth: 400,
    top: 0.25,
    bottom: 0.07,
    side: 0.035,
  },
  {
    id: 'desktop',
    label: '電腦桌布',
    hint: '16:9 橫式',
    width: 1920,
    height: 1080,
    gridWidth: 1000,
    top: 0.09,
    bottom: 0.09,
    side: 0.14,
  },
]

export const isPortraitWallpaper = (preset: ExportPreset): boolean =>
  Boolean(preset.width && preset.height && preset.height > preset.width)

export interface ExportInput {
  blocks: TimetableBlock[] // 要畫的色塊（不含預覽）
  columns: DayColumn[]
  rows: Period[]
  preset: ExportPreset
  title: string // 課表名稱
  subtitle: string // 學分摘要
  dark?: boolean // 圖片用深色主題（和網站目前的顯示模式無關）
  align?: ExportAlign
}

interface ThemeColors {
  background: string
  surface: string
  surface2: string
  border: string
  text: string
  text2: string
  text3: string
  danger: string
  kindText: string
  kinds: Record<CourseKind, { bg: string; accent: string }>
}

const KINDS: CourseKind[] = ['required', 'elective', 'general', 'mixed']

// 顏色定義在 App.vue 的 CSS 變數裡。放一個看不見、套了指定主題的元素來讀，就不用把色碼再抄一份
function readTheme(dark: boolean): ThemeColors {
  const probe = document.createElement('div')
  probe.className = dark ? 'theme-dark' : 'theme-light'
  probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none'
  document.body.appendChild(probe)
  const style = getComputedStyle(probe)
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback
  const colors: ThemeColors = {
    background: read('--bg', dark ? '#13151c' : '#f0f2f8'),
    surface: read('--surface', dark ? '#1e222e' : '#ffffff'),
    surface2: read('--surface-2', dark ? '#262b39' : '#f6f7fb'),
    border: read('--border', dark ? '#363c4f' : '#e3e6ee'),
    text: read('--text', dark ? '#e7e9f0' : '#1f2333'),
    text2: read('--text-2', dark ? '#adb4c6' : '#5b6275'),
    text3: read('--text-3', dark ? '#9aa1b4' : '#6b7285'),
    danger: read('--danger', '#e53e3e'),
    kindText: read('--kind-text', dark ? '#f4f5f9' : '#23263a'),
    kinds: Object.fromEntries(
      KINDS.map((kind) => [
        kind,
        {
          bg: read(`--kind-${kind}-bg`, '#dcd6f7'),
          accent: read(`--kind-${kind}-accent`, '#6c63d6'),
        },
      ]),
    ) as ThemeColors['kinds'],
  }
  probe.remove()
  return colors
}

const fontFamily = () => getComputedStyle(document.body).fontFamily || 'sans-serif'

function roundRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2)
  context.beginPath()
  context.moveTo(x + r, y)
  context.arcTo(x + width, y, x + width, y + height, r)
  context.arcTo(x + width, y + height, x, y + height, r)
  context.arcTo(x, y + height, x, y, r)
  context.arcTo(x, y, x + width, y, r)
  context.closePath()
}

const HEADER_ROW = 34 // 星期那一列的高度（設計單位）
const MIN_ROW = 30
const NORMAL_ROW = 52

interface GridGeometry {
  width: number
  height: number
  timeWidth: number
  columnWidth: number
  rowHeight: number
}

const gridGeometry = (input: ExportInput, rowHeight: number): GridGeometry => {
  const width = input.preset.gridWidth
  const timeWidth = width < 700 ? 42 : 60
  return {
    width,
    height: HEADER_ROW + input.rows.length * rowHeight,
    timeWidth,
    columnWidth: (width - timeWidth) / input.columns.length,
    rowHeight,
  }
}

// 在目前的座標系（設計單位）裡，從 (0, 0) 畫出整張課表
function drawGrid(
  context: CanvasRenderingContext2D,
  input: ExportInput,
  geometry: GridGeometry,
  colors: ThemeColors,
) {
  const { width, height, timeWidth, columnWidth, rowHeight } = geometry
  const family = fontFamily()
  const compact = width < 700
  const columnOfDay = new Map(input.columns.map((column, index) => [column.day, index]))

  // 底色：格子區、星期列、時間欄、中午列
  context.fillStyle = colors.surface
  context.fillRect(0, 0, width, height)
  context.fillStyle = colors.surface2
  context.fillRect(0, 0, width, HEADER_ROW)
  context.fillRect(0, 0, timeWidth, height)
  input.rows.forEach((period, row) => {
    if (period.noon) context.fillRect(0, HEADER_ROW + row * rowHeight, width, rowHeight)
  })

  // 格線
  context.strokeStyle = colors.border
  context.lineWidth = 1
  context.beginPath()
  for (let row = 0; row <= input.rows.length; row++) {
    const y = Math.round(HEADER_ROW + row * rowHeight) + 0.5
    context.moveTo(0, y)
    context.lineTo(width, y)
  }
  for (let column = 0; column < input.columns.length; column++) {
    const x = Math.round(timeWidth + column * columnWidth) + 0.5
    context.moveTo(x, HEADER_ROW)
    context.lineTo(x, height)
  }
  context.stroke()

  // 星期
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = colors.text2
  context.font = `600 13px ${family}`
  input.columns.forEach((column, index) => {
    context.fillText(column.label, timeWidth + (index + 0.5) * columnWidth, HEADER_ROW / 2 + 1)
  })

  // 節次與上課時間
  input.rows.forEach((period, row) => {
    const centerY = HEADER_ROW + (row + 0.5) * rowHeight
    context.fillStyle = period.noon ? colors.text3 : colors.text
    context.font = `${period.noon ? 500 : 700} ${compact ? 13 : 14}px ${family}`
    context.fillText(period.label, timeWidth / 2, centerY - 6)
    context.fillStyle = colors.text3
    context.font = `400 ${compact ? 9.5 : 10.5}px ${family}`
    context.fillText(period.start, timeWidth / 2, centerY + 9)
  })

  // 課程色塊
  context.textAlign = 'left'
  context.textBaseline = 'top'
  const nameSize = compact ? 11.5 : 12.5
  const placeSize = compact ? 10 : 11
  const nameLine = nameSize * 1.28
  for (const block of input.blocks) {
    const column = columnOfDay.get(block.day)
    if (column === undefined || block.preview) continue
    const laneWidth = columnWidth / block.lanes
    const x = timeWidth + column * columnWidth + block.lane * laneWidth + 2
    const y = HEADER_ROW + block.rowStart * rowHeight + 2
    const blockWidth = laneWidth - 4
    const blockHeight = (block.rowEnd - block.rowStart + 1) * rowHeight - 5
    const kind = colors.kinds[block.kind]

    context.save()
    roundRect(context, x, y, blockWidth, blockHeight, 7)
    context.clip()
    context.fillStyle = kind.bg
    context.fillRect(x, y, blockWidth, blockHeight)
    context.fillStyle = kind.accent
    context.fillRect(x, y, 4, blockHeight)

    const textX = x + 4 + (compact ? 4 : 6)
    const textWidth = blockWidth - 4 - (compact ? 7 : 11)
    const available = blockHeight - 8
    const placeText = [block.week, block.place].filter(Boolean).join(' ')
    // 高度不夠時優先顯示課名，還有空間才放教室
    const maxNameLines = Math.max(
      1,
      Math.floor((available - (placeText ? placeSize * 1.3 : 0)) / nameLine),
    )
    context.font = `600 ${nameSize}px ${family}`
    context.fillStyle = colors.kindText
    const lines = wrapText(
      block.name,
      textWidth,
      maxNameLines,
      (text) => context.measureText(text).width,
    )
    lines.forEach((line, index) => context.fillText(line, textX, y + 5 + index * nameLine))

    const placeY = y + 5 + lines.length * nameLine + 1
    if (placeText && placeY + placeSize <= y + blockHeight - 2) {
      context.font = `400 ${placeSize}px ${family}`
      context.globalAlpha = 0.85
      const [placeLine] = wrapText(
        placeText,
        textWidth,
        1,
        (text) => context.measureText(text).width,
      )
      if (placeLine) context.fillText(placeLine, textX, placeY)
      context.globalAlpha = 1
    }
    context.restore()

    if (block.conflict) {
      context.strokeStyle = colors.danger
      context.lineWidth = 2
      roundRect(context, x + 1, y + 1, blockWidth - 2, blockHeight - 2, 6)
      context.stroke()
    }
  }
}

function drawTitle(
  context: CanvasRenderingContext2D,
  input: ExportInput,
  colors: ThemeColors,
  x: number,
  centerY: number,
  fontSize: number,
) {
  const family = fontFamily()
  context.textAlign = 'left'
  context.textBaseline = 'middle'
  context.fillStyle = colors.text
  context.font = `700 ${fontSize}px ${family}`
  context.fillText(input.title, x, centerY)
  const titleWidth = context.measureText(input.title).width
  context.fillStyle = colors.text2
  context.font = `400 ${Math.round(fontSize * 0.68)}px ${family}`
  context.fillText(input.subtitle, x + titleWidth + fontSize * 0.6, centerY + fontSize * 0.08)
}

// 回傳畫好的 canvas
export function renderTimetableImage(input: ExportInput): HTMLCanvasElement {
  const { preset, dark = false, align = 'center' } = input
  const colors = readTheme(dark)
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) throw new Error('這個瀏覽器不支援 canvas')

  if (!preset.width || !preset.height) {
    // 一般：上方放課表名稱，其餘照課表原本的比例，輸出 2 倍解析度
    const scale = 2
    const padding = 20
    const header = 48
    const geometry = gridGeometry(input, NORMAL_ROW)
    canvas.width = (geometry.width + padding * 2) * scale
    canvas.height = (geometry.height + header + padding) * scale
    context.scale(scale, scale)
    context.fillStyle = colors.surface
    context.fillRect(0, 0, canvas.width, canvas.height)
    drawTitle(context, input, colors, padding, header / 2 + 2, 20)
    context.translate(padding, header)
    drawGrid(context, input, geometry, colors)
    return canvas
  }

  canvas.width = preset.width
  canvas.height = preset.height
  context.fillStyle = colors.background
  context.fillRect(0, 0, canvas.width, canvas.height)

  // 課表可用的區域（像素）；據此算出每一節要多高，課表才會剛好填滿
  const side = preset.side ?? 0.04
  const top = preset.top ?? 0.1
  const bottom = preset.bottom ?? 0.1
  const box = {
    x: preset.width * side,
    y: preset.height * top,
    width: preset.width * (1 - side * 2),
    height: preset.height * (1 - top - bottom),
  }
  const titleHeight = Math.round(preset.width * (preset.width > preset.height ? 0.028 : 0.075))
  const scale = box.width / preset.gridWidth
  const rowHeight = Math.max(
    MIN_ROW,
    ((box.height - titleHeight) / scale - HEADER_ROW) / input.rows.length,
  )
  const geometry = gridGeometry(input, rowHeight)

  // 節次很多、課表比可用區域高時等比例縮小
  const fit = Math.min(1, (box.height - titleHeight) / (geometry.height * scale))
  const drawScale = scale * fit
  const width = geometry.width * drawScale
  const height = geometry.height * drawScale
  const x = box.x + (box.width - width) / 2
  // 置中：整塊（標題＋課表）放在畫面正中間；偏下：放在避開時鐘的可用區域裡
  const areaTop = align === 'center' ? (preset.height - box.height) / 2 : box.y
  const y = areaTop + titleHeight + (box.height - titleHeight - height) / 2

  drawTitle(context, input, colors, x + 4, y - titleHeight / 2, Math.round(titleHeight * 0.42))

  context.save()
  roundRect(context, x, y, width, height, Math.round(preset.width * 0.018))
  context.clip()
  context.translate(x, y)
  context.scale(drawScale, drawScale)
  drawGrid(context, input, geometry, colors)
  context.restore()
  return canvas
}
