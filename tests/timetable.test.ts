import { describe, expect, it } from 'vitest'
import { buildTimetableBlocks } from '@/utils/timetable'
import { course, detail, untimed } from './helpers'

describe('buildTimetableBlocks', () => {
  it('一段連續的上課時間是一個色塊，並算出所在的列', () => {
    const { blocks } = buildTimetableBlocks([
      course('A', { course_detail: [detail(2, [5, 6, 7])] }),
    ])
    expect(blocks).toHaveLength(1)
    expect(blocks[0]).toMatchObject({ day: 2, rowStart: 5, rowEnd: 7, conflict: false, lanes: 1 })
  })

  it('時間重疊的兩門課標示衝堂，並排成兩欄', () => {
    const { blocks } = buildTimetableBlocks([
      course('A', { course_detail: [detail(1, [3, 4])] }),
      course('B', { course_detail: [detail(1, [4, 5])] }),
    ])
    expect(blocks.every((block) => block.conflict)).toBe(true)
    expect(blocks.map((block) => block.lanes)).toEqual([2, 2])
    expect(new Set(blocks.map((block) => block.lane))).toEqual(new Set([0, 1]))
  })

  it('單週與雙週的課並排顯示但不算衝堂', () => {
    const { blocks } = buildTimetableBlocks([
      course('A', { course_detail: [detail(1, [3], 'A101', 'O')] }),
      course('B', { course_detail: [detail(1, [3], 'A101', 'E')] }),
    ])
    expect(blocks.some((block) => block.conflict)).toBe(false)
    expect(blocks.map((block) => block.week).sort()).toEqual(['單週', '雙週'])
    expect(blocks[0].lanes).toBe(2)
  })

  it('三門課連鎖重疊（A–B、B–C）時，A 和 C 可以共用一欄', () => {
    const { blocks } = buildTimetableBlocks([
      course('A', { course_detail: [detail(1, [1, 2])] }),
      course('B', { course_detail: [detail(1, [2, 3])] }),
      course('C', { course_detail: [detail(1, [3, 4])] }),
    ])
    const lane = Object.fromEntries(blocks.map((block) => [block.courseID, block.lane]))
    expect(blocks[0].lanes).toBe(2)
    expect(lane.A).toBe(lane.C)
    expect(lane.B).not.toBe(lane.A)
  })

  it('回報課表是否用到週末與晚上', () => {
    const weekday = buildTimetableBlocks([course('A')])
    expect(weekday).toMatchObject({ hasWeekend: false, hasEvening: false })
    const night = buildTimetableBlocks([course('N', { course_detail: [detail(6, [10, 11])] })])
    expect(night).toMatchObject({ hasWeekend: true, hasEvening: true })
  })

  it('預覽中的課會加進來並標示衝堂；已經選了的課不重複預覽', () => {
    const selected = [course('A', { course_detail: [detail(1, [3, 4])] })]
    const preview = course('P', { course_detail: [detail(1, [4])] })
    const { blocks } = buildTimetableBlocks(selected, preview)
    expect(blocks.find((block) => block.courseID === 'P')).toMatchObject({
      preview: true,
      conflict: true,
    })
    expect(buildTimetableBlocks(selected, selected[0]).blocks).toHaveLength(1)
  })

  it('時間未定的課不產生色塊', () => {
    expect(buildTimetableBlocks([course('T', { course_detail: [untimed()] })]).blocks).toEqual([])
  })
})
