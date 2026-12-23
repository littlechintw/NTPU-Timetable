# 北大課程試排（NTPU Timetable）

[國立臺北大學](https://www.ntpu.edu.tw/)**非官方**的課程試排工具。搜尋課程、套用篩選條件、把課加進課表看看會不會衝堂，排出理想的課表後再到學校官方選課系統實際選課。

**線上使用：[ntpu-timetable.littlechin.tw](https://ntpu-timetable.littlechin.tw)**

> ⚠️ 這是學生自製的非官方工具，僅供試排參考，並不會真的幫你選到課，也不保證課程資料完全正確即時。請以學校官方選課系統及公告為準。

[![操作示範](docs/assets/tutorial-preview.gif)](https://youtu.be/5G3vLKcm_mo)

- 📖 [使用說明](docs/USAGE.md)（電腦版、手機版）
- 📄 [PDF 說明書](https://ntpu-timetable.littlechin.tw/manual.pdf)
- 🎬 [完整教學影片](https://youtu.be/5G3vLKcm_mo)（約 4 分鐘，含旁白與字幕）

## 特色

- **找課與課表並列**：左邊找課、右邊課表，找課時課表一直在畫面上；手機版用底部分頁切換。
- **邊打邊搜尋**：課名、教師、課號、系所皆可搜尋，支援多個關鍵字（空白分隔），課名越符合的排越前面。
- **多條件篩選**：學制、系所、年級、通識向度、必修／選修／通識、學分數、上課時間，還能「只看不衝堂的課」。
- **加入前先預覽**：滑鼠停在課程上，課表就會用虛線顯示它的時段；衝堂會直接寫出「和哪一門課衝堂」。
- **依課程類別上色**：必修、選修、通識各一種顏色，紅色保留給衝堂。
- **分享與保存**：分享連結（含 QR Code）、存成圖片（一般／手機桌布／摺疊機／電腦桌布比例，先預覽再下載）、複製課號；課表存在瀏覽器裡，免登入。
- **多份課表**：可以存好幾份並各自命名（A、B 方案）；打開別人分享的連結時可以存成新的課表，不會蓋掉自己的。
- **深色模式**：自動偵測系統偏好，也可手動切換並記住選擇。
- **資料自動更新**：GitHub Actions 定期從學校課程查詢系統抓取最新資料，旺季（1、2、8、9 月）每週三、五，其他月份每週三，課程內容沒變就不會產生 commit。

## 技術棧

- [Vue 3](https://vuejs.org/)（`<script setup>`）+ [TypeScript](https://www.typescriptlang.org/) + [Vite](https://vite.dev/)
- 狀態管理：[Pinia](https://pinia.vuejs.org/)；測試：[Vitest](https://vitest.dev/)
- 課程資料爬蟲：Python（`requests` + `BeautifulSoup`），見 [`clawer/main.py`](clawer/main.py)
- 部署：GitHub Actions 建置後發布到 GitHub Pages（自訂網域 `ntpu-timetable.littlechin.tw`）

## 開發

需要 Node.js `>=22.12.0`。

```sh
npm install         # 安裝依賴
npm run dev         # 啟動開發伺服器（含 HMR）
npm test            # 執行單元測試
npm run type-check  # TypeScript 型別檢查
npm run build       # 型別檢查後建置正式版本到 dist/
npm run lint        # ESLint 檢查並自動修正
npm run format      # Prettier 格式化 src/ 與 tests/
```

### 專案結構

```
src/
├─ views/HomeView.vue        # 首頁版面（桌面並列／手機分頁）與各視窗的接線
├─ components/home/          # 首頁元件
│  ├─ CourseSidebar          #   找課側欄：搜尋列 + 搜尋結果／已選課程清單
│  ├─ CourseSearchPanel      #   搜尋列與已套用的篩選條件
│  ├─ CourseFilterPanel      #   篩選選項（含 TimeSlotGrid 上課時間格）
│  ├─ TimetablePanel         #   課表區塊：工具列、格子、圖例
│  ├─ TimetableToolbar       #   切換課表、學分摘要、分享、存圖
│  ├─ TimetableGrid          #   課表格子與色塊
│  └─ *Modal                 #   課程資訊／分享／匯入分享／存成圖片／我的課表／說明／異動通知
├─ components/               # 全站共用：圖示（AppIcon）、提示訊息（ToastHost）
├─ composables/              # 加入／移除課程（courseActions）、分享連結（shareLink）、課表顯示內容（timetableView）
├─ stores/                   # Pinia：課程資料、課表與已選課程（localStorage）、搜尋與篩選、介面狀態
├─ utils/                    # 純函式：時間／衝堂、篩選與排序、顯示格式、課表色塊、匯出圖片、文字斷行
├─ types.ts                  # 共用型別（課程資料、課表、色塊、篩選條件…）
├─ config/links.ts           # 對外連結與設定（教學影片、說明文件、Google 代碼 ID、回報信箱）
├─ assets/ui.css             # 共用的卡片／按鈕／標籤／輸入框樣式
└─ App.vue                   # 版面外框、頂部導覽列、深淺色的顏色變數

tests/                       # Vitest 單元測試（衝堂、課表色塊、篩選、分享連結、課表儲存與異動比對…）
scripts/docs-media/          # 產生說明文件的截圖、教學影片、PDF 說明書（見該資料夾的 README）
```

### 課程資料

課程資料由 [`clawer/main.py`](clawer/main.py) 向北大課程查詢系統抓取，寫成 `clawer/all_course_list.json`；`config.json` 決定要抓哪個學年學期。要手動跑一次爬蟲：

```sh
pip install -r clawer/requirements.txt
python3 clawer/main.py
```

正式環境的資料更新由 [`.github/workflows/Clawer.yml`](.github/workflows/Clawer.yml) 排程執行並自動提交（旺季每週三、五晚上 8 點，其他月份每週三晚上 8 點，台灣時間）。

`config.json` 的學年學期不用再手動切換：[`.github/workflows/CheckNextSemester.yml`](.github/workflows/CheckNextSemester.yml) 會在 12-2 月、6-8 月的週二、五自動探測下一學期是否已在北大課程查詢系統開放，一偵測到就更新 `config.json` 並立即跑一次爬蟲。

每次開啟時前端會把已選課程和最新資料比對：同學期內容有變（改時間、教室、老師）的課會自動更新並留在課表，停開的課會移除並通知；換學期時，上學期的課會整批移到「過去學期」保留（唯讀），課表清空重排。分享連結帶有學期，別的學期的連結不會被載入（見 [`reconcile`](src/stores/selection.ts)）。

### 說明文件與教學影片

截圖、教學影片和 PDF 說明書都是用腳本對著實際網站自動產生的，介面有改動時重新執行即可，細節見 [`scripts/docs-media/README.md`](scripts/docs-media/README.md)：

```sh
cd scripts/docs-media
npm install
npm run all   # 截圖 → PDF 說明書 → 教學影片
```

影片上傳到 YouTube 之後，把網址填進 [`src/config/links.ts`](src/config/links.ts) 的 `TUTORIAL_VIDEO_URL`，網站的「使用說明」視窗就會出現「教學影片」按鈕。

## 問題回報

- 使用上的問題或建議：`ntpu-timetable-support@googlegroups.com`
- 程式錯誤（bug）或功能建議：[GitHub Issues](https://github.com/littlechintw/NTPU-Timetable/issues)
