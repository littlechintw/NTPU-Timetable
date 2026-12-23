// 把文字依寬度斷行（純函式，量字寬的方法由外部傳入，方便測試）。
// 中文可以在任何字之間斷行；英數字盡量整個詞一起換行，真的放不下才拆開。

export type MeasureText = (text: string) => number

const tokenize = (text: string): string[] => text.match(/[A-Za-z0-9]+|\s+|[^A-Za-z0-9\s]/gu) ?? []

// 回傳最多 maxLines 行；放不完時最後一行以「…」結尾
export function wrapText(
  text: string,
  maxWidth: number,
  maxLines: number,
  measure: MeasureText,
): string[] {
  if (maxLines <= 0 || maxWidth <= 0) return []
  const lines: string[] = []
  let line = ''

  const pushLine = () => {
    lines.push(line.trimEnd())
    line = ''
  }

  for (const token of tokenize(text)) {
    if (/^\s+$/.test(token)) {
      if (line) line += ' ' // 行首的空白不要
      continue
    }
    if (measure(line + token) <= maxWidth) {
      line += token
      continue
    }
    if (line) pushLine()
    if (measure(token) <= maxWidth) {
      line = token
      continue
    }
    // 一個詞比整行還寬：逐字拆開
    for (const char of token) {
      if (line && measure(line + char) > maxWidth) pushLine()
      line += char
    }
  }
  if (line) pushLine()

  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  let last = kept[maxLines - 1]
  while (last && measure(`${last}…`) > maxWidth) last = last.slice(0, -1)
  kept[maxLines - 1] = `${last}…`
  return kept
}
