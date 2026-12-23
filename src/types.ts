// 全站共用的資料型別。課程資料的欄位名稱沿用爬蟲產生的 all_course_list.json。

/** 單雙週：A 每週、O 單週、E 雙週 */
export type WeekCategory = 'A' | 'O' | 'E' | string

/** 一筆上課時間。時間未定時 courseTime／sessions 會是字串 "N/A" */
export interface CourseDetail {
  courseTime: number | string // 星期幾：1=週一 … 7=週日
  time_category: WeekCategory
  sessions: number[] | string // 節次
  place: string
  place2?: string // 第二教室（少數課程有，例如戶外課的雨天備用教室）
  original?: string // 學校網頁上的原始文字
}

/** 已確認有時間的上課資料 */
export interface ValidCourseDetail extends CourseDetail {
  courseTime: number
  sessions: number[]
}

/** 一筆「開放修課的系所／年級／班別」 */
export interface DepartmentLevel {
  grade: string
  class: string
  category: string // 系所名稱（不含年級班別），少數為 "N/A"
  original: string // 例如「經濟系1A」「105-向度二」
}

export interface Course {
  year: string
  semester: string
  courseID: string
  department: string
  department_level?: DepartmentLevel[]
  compulsory?: string[] // 與 department_level 一一對應的必選修代碼
  title?: { ch?: string; en?: string; other?: string } // other：備註
  teacher?: string[] | string
  category?: string
  credit?: string
  hours?: string
  language?: string
  course_detail?: CourseDetail[]
  sign?: string
  sign_people?: string
  max_people?: string
}

/** 一份已儲存的課表 */
export interface Timetable {
  id: string
  name: string
  courses: Course[]
}

/** 學年與學期，例如 115 學年第 2 學期 */
export interface Term {
  year: string
  semester: string
}

/** 過去學期的課表：換學期時從課表移出、保留下來供查看（不能再編輯） */
export interface ArchivedTimetable extends Term {
  id: string
  name: string
  courses: Course[]
}

export type CourseKind = 'required' | 'elective' | 'general' | 'mixed'

/** 清單上的小標籤 */
export interface CourseTag {
  text: string
  kind: 'type' | 'plain'
}

/** 一段上課時間的顯示文字 */
export interface CourseTimeText {
  text: string
  place: string
  place2: string // 第二教室，沒有時為空字串
}

/** 搜尋結果／已選課程清單的一列 */
export interface CourseListEntry {
  courseID: string
  name: string
  teacher: string
  credit?: string
  hours?: string
  department: string
  times: CourseTimeText[]
  tags: CourseTag[]
  conflictWith?: string[] // 與它衝堂的已選課程名稱
}

/** 課表上的一個色塊（一段連續的上課時間） */
export interface TimetableBlock {
  key: string
  courseID: string
  name: string
  place: string
  place2: string // 第二教室，沒有時為空字串
  week: string // 「單週」「雙週」或空字串
  weekCode: WeekCategory
  day: number
  rowStart: number // 課表列（0 起算，含中午列）
  rowEnd: number
  evening: boolean
  kind: CourseKind
  preview: boolean // 滑鼠停在搜尋結果上時的預覽
  conflict: boolean
  lane: number // 與其他課重疊時並排的第幾欄
  lanes: number // 這一群重疊的課總共幾欄
}

export interface TimetableLayout {
  blocks: TimetableBlock[]
  hasWeekend: boolean
  hasEvening: boolean
}

/** 課表的一列（節次） */
export interface Period {
  label: string
  start: string
  end: string
  noon?: boolean
  evening?: boolean
}

export interface DayColumn {
  day: number
  label: string
}

/** 篩選條件：同類別內是 OR，不同類別之間是 AND */
export interface Filters {
  programs: string[] // 學制
  departments: string[] // 系所（department_level.category）
  grades: string[] // 年級
  dimensions: string[] // 通識向度（department_level.original）
  courseTypes: string[] // 必修／選修／通識
  credits: string[] // '0' ~ '3' 或 '4+'
  timeSlots: string[] // 例如「週三下午」
}
export type FilterKey = keyof Filters

export type FilterVerdict =
  | { ok: true }
  | {
      ok: false
      reason: 'program' | 'department' | 'dimension' | 'credit' | 'time' | 'time-undetermined'
    }

/** 開啟網站時發現已選課程有異動的通知 */
export interface ChangeNotice {
  key: string
  courseID: string
  title: string
  timetableName: string // 只有一份課表時為空字串
  // updated：內容有變，已更新；removed：停開或課號變動，已移除；archived：過去學期的課，已移到「過去學期」
  type: 'updated' | 'removed' | 'archived'
  before: string
  after: string | null
}

export interface ToastOptions {
  actionLabel?: string
  action?: (() => void) | null
  duration?: number
}

export interface Toast {
  id: number
  message: string
  actionLabel: string
  action: (() => void) | null
}
