# 服務學習・把溫暖帶回來｜永平高中 103 班福德護理之家關懷活動

2026.12.23（三）14:00–16:00，主題「平安吉祥」。

學生用手機打開連結就能直接發表心得，也能看到全班的心得分享牆（每 30 秒自動更新）。做法與「SEL 感恩微行動挑戰牆」相同。

## 功能

- 免密碼，選自己的座號姓名就能發表；已發表者選單旁有 ✅，用同一支手機再選一次可修改。
- 全班心得瀑布流牆，可依「活動環節」「跨文化視角」篩選，可按讚，點開看全文。
- 進度條；未打卡名單只在教師後台看得到（篩選「未繳交」）。
- 教師模式：頁面右上角「教師管理登入」，密碼 `yphs225`。登入後頁面上方出現「教師管理工具」，分四項附說明：①繳交狀況總覽（完整姓名、檢視全文、隱藏／公開、刪除）、②匯出全班紀錄 CSV（含真實姓名，Excel 不亂碼）、③清空測試資料、④登出；每張心得卡片也有「老師專用」區（完整姓名、隱藏、刪除）。
- **前台所有畫面姓名一律遮罩**：王品閎 → 王＊閎。完整姓名只存在老師的 Google 試算表，公開網址拿不到。
- 同學不能覆蓋別人的心得：每則心得綁定發表時的那支手機，換手機要修改請老師刪除後重發。

## 架構

| 部分 | 放在哪裡 | 費用 |
|---|---|---|
| 網頁（學生打開的連結） | GitHub Pages：`docs/` 資料夾 | 免費 |
| 後端 | Google Apps Script：`apps_script/Code.gs` | 免費 |
| 心得、名單 | 老師自己的 Google 試算表 | 免費 |

GitHub repo 是公開的，所以學生名單和教師密碼**不會**上傳，只放在老師電腦的 `apps_script/本機設定.local.gs`（已用 `.gitignore` 排除）。

---

## 一、設定 Google 後端（只要做一次）

建議用 d225@yphs.tw（與感恩牆相同）。

1. 到 <https://script.google.com>，按「新專案」，專案名稱改成「103班福德心得牆」。
2. 把 **`apps_script/貼到AppsScript.local.gs`** 的內容全部貼進預設的 `程式碼.gs`（這個檔案已把 Code.gs 與名單、密碼合併好，只有你電腦上有）。
3. 上方函式選單選 **setup**，按「執行」。依畫面「審查權限」→ 選帳號 →「進階」→「前往（不安全）」→「允許」。執行紀錄會出現試算表網址。
4. 部署成網頁應用程式：右上角「部署」→「新增部署作業」→ 齒輪選「網頁應用程式」。
   - **執行身分：我**
   - **誰可以存取：所有人**
   - 按「部署」，複製「網頁應用程式網址」（`…/exec` 結尾）。
5. 把網址貼進 `docs/config.js` 的引號裡：`window.FUDE_API_URL = 'https://script.google.com/macros/s/xxxx/exec';`

**之後如果修改了 Code.gs**：重新貼上新版，再到「部署 → 管理部署作業 → 編輯（鉛筆）→ 版本：新版本 → 部署」，網址不會變。

## 二、推上 GitHub 並開啟 GitHub Pages（帳號 d225d225）

```bash
cd ~/Documents/fude-care-wall-103
git add .
git commit -m "Add 103 class reflection wall"
git branch -M main
git remote add origin https://github.com/d225d225/fude-care-wall-103.git
git push -u origin main
```

事先在 GitHub 建立公開 repo `fude-care-wall-103`。推完後到 **Settings → Pages**：Source 選 **Deploy from a branch**，Branch 選 `main`、資料夾選 **`/docs`**，按 Save。

學生連結：`https://d225d225.github.io/fude-care-wall-103/`（可轉成 QR Code 貼在教室或傳到班級群組）。

## 日常管理

- 看原始資料：打開 setup 建立的 Google 試算表（「貼文」「名單」分頁）。
- 改密碼：Apps Script →「專案設定」→「指令碼屬性」→ 修改 `TEACHER_PASSWORD`。
- 活動後請先在後台「匯出 CSV」留存。
- 上線前測試用的貼文，用後台「清空所有測試資料」一次清除（名單會保留）。

## 本機預覽與測試（開發用）

本機預覽會用模擬的 Google 服務直接執行 Code.gs，資料存在 `data/`。

```bash
node server.js              # 打開 http://localhost:3281
node tests/test_backend.js  # 後端自動測試
```

## 檔案說明

| 檔案 | 用途 |
|---|---|
| `docs/index.html` | 網頁畫面（GitHub Pages） |
| `docs/config.js` | 後端網址 |
| `apps_script/Code.gs` | Google 後端 |
| `apps_script/本機設定.local.gs` | 名單＋教師密碼（**不上傳**） |
| `apps_script/貼到AppsScript.local.gs` | 上面兩者合併，直接貼進 Apps Script（**不上傳**） |
| `server.js`、`tests/` | 本機預覽與測試 |
