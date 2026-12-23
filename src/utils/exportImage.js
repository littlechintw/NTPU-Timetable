// 把課表畫成圖片：先用 html2canvas 把課表格子畫出來，再依選擇的比例排進一張底圖裡。
// 桌布比例會在上方留白給手機的時鐘，課表放在中間偏下，設成鎖定畫面時不會被擋住。

// width／height 是輸出圖片的像素；gridWidth 是畫課表時使用的版面寬度（CSS px），越小字越大；
// top／bottom／side 是留白佔整張圖的比例
export const exportPresets = [
  {
    id: 'normal',
    label: '一般',
    hint: '課表原本的比例，適合傳到群組或列印',
    gridWidth: 900,
  },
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

const HEADER_ROW = 34 // 星期那一列的高度（CSS px）
const MIN_ROW = 30
const TITLE_FONT = '"Inter", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif'

const roundRect = (context, x, y, width, height, radius) => {
  context.beginPath()
  context.moveTo(x + radius, y)
  context.arcTo(x + width, y, x + width, y + height, radius)
  context.arcTo(x + width, y + height, x, y + height, radius)
  context.arcTo(x, y + height, x, y, radius)
  context.arcTo(x, y, x + width, y, radius)
  context.closePath()
}

// 回傳畫好的 canvas。gridElement：畫面上的課表格子；rowCount：節次列數；
// title／subtitle：圖片上的課表名稱與學分摘要；dark：圖片用深色主題（和網站目前的顯示模式無關）；
// align：桌布上課表的位置，'center' 垂直置中、'lower' 偏下避開鎖定畫面的時鐘
export async function renderTimetableImage({
  gridElement,
  rowCount,
  preset,
  title,
  subtitle,
  dark = false,
  align = 'center',
}) {
  const { default: html2canvas } = await import('html2canvas') // 體積不小，要用時才載入
  // 顏色在 onclone 裡、套用完主題之後才讀得到
  const colors = { surface: '#ffffff', background: '#f2f3f8', text: '#1c1e26', sub: '#555b6e' }

  const fixed = Boolean(preset.width)
  // 桌布：課表可用的區域（px），據此算出每一節要多高，課表才會剛好填滿
  const box = fixed
    ? {
        x: preset.width * preset.side,
        y: preset.height * preset.top,
        width: preset.width * (1 - preset.side * 2),
        height: preset.height * (1 - preset.top - preset.bottom),
      }
    : null
  const titleHeight = fixed
    ? Math.round(preset.width * (preset.id === 'desktop' ? 0.028 : 0.075))
    : 0
  const scale = fixed ? box.width / preset.gridWidth : 2
  const rowHeight = fixed
    ? Math.max(MIN_ROW, ((box.height - titleHeight) / scale - HEADER_ROW) / rowCount)
    : 52

  const grid = await html2canvas(gridElement, {
    scale,
    backgroundColor: null,
    windowWidth: Math.max(1280, preset.gridWidth + 100),
    onclone: (clonedDocument, element) => {
      // 在複製出來的頁面上切換主題，不影響使用者正在看的畫面
      clonedDocument.body.classList.toggle('dark-mode', dark)
      const style = clonedDocument.defaultView.getComputedStyle(clonedDocument.body)
      const read = (name, fallback) => style.getPropertyValue(name).trim() || fallback
      colors.surface = read('--surface', dark ? '#1e2029' : '#ffffff')
      colors.background = read('--bg', dark ? '#14151b' : '#f2f3f8')
      colors.text = read('--text', dark ? '#f1f2f6' : '#1c1e26')
      colors.sub = read('--text-2', dark ? '#b5bac9' : '#555b6e')
      element.style.background = colors.surface
      element.style.width = `${preset.gridWidth}px`
      element.style.gridTemplateRows = `${HEADER_ROW}px repeat(${rowCount}, ${rowHeight}px)`
      // 桌布寬度有限：時間欄縮窄一點，把空間留給課程
      if (preset.gridWidth < 700) element.style.setProperty('--tt-time-w', '2.6rem')
    },
  })

  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')

  if (!fixed) {
    // 一般：上方加課表名稱，其餘照課表原本的比例
    const padding = 40
    const header = 96
    canvas.width = grid.width + padding * 2
    canvas.height = grid.height + header + padding
    context.fillStyle = colors.surface
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.textBaseline = 'middle'
    context.fillStyle = colors.text
    context.font = `700 40px ${TITLE_FONT}`
    context.fillText(title, padding, header / 2 + 4)
    const titleWidth = context.measureText(title).width
    context.fillStyle = colors.sub
    context.font = `400 26px ${TITLE_FONT}`
    context.fillText(subtitle, padding + titleWidth + 24, header / 2 + 8)
    context.drawImage(grid, padding, header)
    return canvas
  }

  canvas.width = preset.width
  canvas.height = preset.height
  context.fillStyle = colors.background
  context.fillRect(0, 0, canvas.width, canvas.height)

  // 課表太高時（節次很多）等比例縮小放進可用區域
  const fit = Math.min(1, box.width / grid.width, (box.height - titleHeight) / grid.height)
  const width = grid.width * fit
  const height = grid.height * fit
  const x = box.x + (box.width - width) / 2
  // 置中：整塊（標題＋課表）放在畫面正中間；偏下：放在避開時鐘的可用區域裡
  const areaTop = align === 'center' ? (preset.height - box.height) / 2 : box.y
  const y = areaTop + titleHeight + (box.height - titleHeight - height) / 2

  const fontSize = Math.round(titleHeight * 0.42)
  context.textBaseline = 'middle'
  context.fillStyle = colors.text
  context.font = `700 ${fontSize}px ${TITLE_FONT}`
  context.fillText(title, x + 4, y - titleHeight / 2)
  const titleWidth = context.measureText(title).width
  context.fillStyle = colors.sub
  context.font = `400 ${Math.round(fontSize * 0.7)}px ${TITLE_FONT}`
  context.fillText(subtitle, x + titleWidth + fontSize * 0.6, y - titleHeight / 2 + fontSize * 0.08)

  const radius = Math.round(preset.width * 0.018)
  context.save()
  roundRect(context, x, y, width, height, radius)
  context.clip()
  context.drawImage(grid, x, y, width, height)
  context.restore()
  return canvas
}
