import { describe, expect, it } from 'vitest'
import { wrapText } from '@/utils/textWrap'

// 假設每個字寬 10：中文字和英數字一樣寬，方便算
const measure = (text: string) => text.length * 10

describe('wrapText', () => {
  it('放得下就不換行', () => {
    expect(wrapText('會計學', 100, 3, measure)).toEqual(['會計學'])
  })

  it('中文可以在任何字之間斷行', () => {
    expect(wrapText('電腦概論與程式設計', 40, 5, measure)).toEqual(['電腦概論', '與程式設', '計'])
  })

  it('英文字盡量整個詞一起換行', () => {
    expect(wrapText('AI Vibe Coding', 70, 3, measure)).toEqual(['AI Vibe', 'Coding'])
  })

  it('一個詞比整行還寬時才拆開', () => {
    expect(wrapText('Supercalifragilistic', 80, 5, measure)).toEqual([
      'Supercal',
      'ifragili',
      'stic',
    ])
  })

  it('超過行數上限時最後一行以刪節號結尾，而且不超過寬度', () => {
    const lines = wrapText('電腦概論與程式設計', 40, 2, measure)
    expect(lines).toEqual(['電腦概論', '與程式…'])
    expect(lines.every((line) => measure(line) <= 40)).toBe(true)
  })

  it('沒有空間時回傳空陣列', () => {
    expect(wrapText('會計學', 100, 0, measure)).toEqual([])
    expect(wrapText('會計學', 0, 2, measure)).toEqual([])
  })
})
