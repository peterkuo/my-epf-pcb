# my-epf-pcb 接手紀錄

## 基本資訊與發布狀態

- **Slug / 專案名稱**：`my-epf-pcb`
- **顯示名稱**：MY EPF & PCB Net Salary（中文：馬來西亞 EPF 與 PCB 薪資實領）
- **地區分類**：**(A) 類硬法規／硬格式地區限定 App**，`data-region="MY"`（Malaysia）
- **目前版本**：`v001 · Beta`（`version.js`: `v001`）
- **支援語系**：雙語 `[ms, en]`（首選不支援自動回退 `en`；`#language` 依 R127 收進「？」頂端；摘除 `Beta` 轉正前須補齊全 18 語 UI）
- **獨立評審團 2.1 最終分數**：**93 / 100**（第 2 輪複驗，零 P0、零 P1；R105 / R110 / R099 / R053 / R127 / R130 / R170 全數 Pass）
- **GH 發布狀態**：已完成乾淨本機 `git commit` 與 Local `catalog.mjs` 登記，**待 GH 發布員統一建倉、推送、啟用 Pages 與投遞 `directory-queue`**。

## 法規常數與維護追蹤（R130）

- `calc.js` 導出 `LAW_META`：
  - `region: 'MY'`
  - `taxYear: '2025-2026'`
  - `effectiveFrom: '2025-01-01'`
  - `reviewDue: '2027-01-01'`
  - `authority: 'KWSP (EPF), PERKESO (SOCSO/EIS) & LHDN (HASiL)'`
  - `officialUrl: 'https://www.hasil.gov.my/'`
- 若系統日期跨過 `reviewDue`（UTC 比對），`#lawReviewBanner` 自動顯示低調黃色警示條提醒以最新官方公告為準，仍保持開放試算。

## 硬防線與雙端實測紀錄

- `node tools/icons.mjs`：已產出幾何薪資條 SVG/PNG 圖示（180 / 192 / 512）。
- `node tools/prepare-preview.mjs`：產出 `v001` 與同步 `offline.html`。
- `node --test tools/verify.mjs`：**20/20 Pass**（含 `[ms, en]` 回退、`LAW_META` / `isLawReviewDue`、EPF RM 5,000 13%/12% 門檻、SOCSO/EIS RM 6,000 上限、PCB 階梯稅率與 RM 35,000 回扣、Target Net → Gross 反向精算、整數 sen 零尾差守恆、18 語 `directory-names.json`、離線精確白名單、SW 快取隔離、無孤兒控件）。
- `node ../webapp-kit/tools/stability-lint.mjs . --strict`：**0 error(s), 0 warn(s)**。
- `node ../webapp-kit/tools/stability-smoke.mjs .`：**8/8 gates Pass**（無頭 Edge 隔離情境、`Browser.setDownloadBehavior: deny`）。
- **雙端截圖實測**：
  - 桌機 `1280×800`：雙欄一屏、`shRatio = 1.12`（`≤ 1.25`）、零內層捲動條、零水平溢位。
  - 手機 `390×844`：`<header>` 高度 `44px`（`≤ 56px`）、輸入頁 `shRatio = 1.00`、薪資單頁 `shRatio = 1.55`（`≤ 1.6`）、即時摘要條與主操作皆落在首屏拇指區。

## 公開清單 18 語系一句話自然簡介草稿（R040）

- `en`: Estimate Malaysia monthly take-home pay with 2025–2026 KWSP EPF, PERKESO SOCSO, EIS, and LHDN PCB deductions offline.
- `zh-TW`: 離線試算馬來西亞 2025–2026 年 KWSP EPF 公積金、PERKESO 社險、就業保險與 LHDN PCB 預扣稅後月領實薪（適用馬來西亞）。
- `zh-CN`: 离线试算马来西亚 2025–2026 年 KWSP EPF 公积金、PERKESO 社险、就业保险与 LHDN PCB 预扣税后月领实薪（仅限马来西亚）。
- `ja`: マレーシアの2025–2026年KWSP EPF・PERKESO SOCSO・EIS・LHDN PCB控除後の手取り月給をオフライン試算。
- `ko`: 말레이시아 2025–2026년 KWSP EPF, PERKESO SOCSO, EIS 및 LHDN PCB 공제 후 실수령 월급을 오프라인으로 계산합니다.
- `es`: Calcula sin conexión el salario neto mensual en Malasia con deducciones KWSP EPF, PERKESO SOCSO, EIS y LHDN PCB (2025–2026).
- `pt`: Calcule offline o salário líquido mensal na Malásia com descontos de KWSP EPF, PERKESO SOCSO, EIS e LHDN PCB (2025–2026).
- `fr`: Estimez hors ligne le salaire net mensuel en Malaisie avec KWSP EPF, PERKESO SOCSO, EIS et LHDN PCB (taux 2025–2026).
- `de`: Berechnet offline das monatliche Nettogehalt in Malaysia mit KWSP EPF, PERKESO SOCSO, EIS und LHDN PCB (Sätze 2025–2026).
- `it`: Calcola offline lo stipendio netto mensile in Malesia con detrazioni KWSP EPF, PERKESO SOCSO, EIS e LHDN PCB (2025–2026).
- `ru`: Офлайн-расчет чистой месячной зарплаты в Малайзии с вычетами KWSP EPF, PERKESO SOCSO, EIS и LHDN PCB (ставки 2025–2026).
- `tr`: Malezya için 2025–2026 KWSP EPF, PERKESO SOCSO, EIS ve LHDN PCB kesintileriyle aylık net maaşı çevrimdışı hesaplayın.
- `ar`: احسب صافي الراتب الشهري في ماليزيا دون اتصال وفق معدلات KWSP EPF وPERKESO SOCSO وEIS وLHDN PCB لعام 2025–2026.
- `hi`: मलेशिया के 2025–2026 KWSP EPF, PERKESO SOCSO, EIS और LHDN PCB कटौती के बाद मासिक शुद्ध वेतन की ऑफ़लाइन गणना करें।
- `bn`: মালয়েশিয়ার ২০২৫–২০২৬ KWSP EPF, PERKESO SOCSO, EIS এবং LHDN PCB কর্তনের পর মাসিক নিট বেতন অফলাইনে হিসাব করুন।
- `id`: Hitung gaji bersih bulanan Malaysia secara luring dengan potongan KWSP EPF, PERKESO SOCSO, EIS, dan LHDN PCB (2025–2026).
- `vi`: Tính lương thực nhận hàng tháng tại Malaysia ngoại tuyến theo mức khấu trừ KWSP EPF, PERKESO SOCSO, EIS và LHDN PCB 2025–2026.
- `th`: คำนวณเงินเดือนสุทธิรายเดือนของมาเลเซียแบบออฟไลน์ตามอัตรา KWSP EPF, PERKESO SOCSO, EIS และ LHDN PCB ปี 2025–2026

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-27T12:46:14.950Z
- **GitHub 儲存庫**：https://github.com/peterkuo/my-epf-pcb（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/my-epf-pcb/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs my-epf-pcb --sync --queue` 投遞至 `webApps` 待合批收錄。

## 2026-12-28 · v002 Beta · 修繕交接

- 反推先核對月薪上限的實領，無法達標即停列毛薪及薪資單。目標 RM 5000 以正推回代，RM 1000000 停算，改回有效值立即恢復。 子女人數限定 0 至 10 整數，扣除額超限停算。
- 保留 v001 歷史及 Beta 語系，修復版僅本機提交。待獨立驗收通過後由發布員更新 Pages 與上架。
- verify 與回歸 21 項通過，strict lint 0 error / 0 warn，smoke 8/8。Edge 1280×800、390×844 觸控模擬與單檔截圖，2.1 內評 95 分，零 P0／P1。
- R105、R110、R099、R053、R203 通過。輸入即算，切方向反推 5000，驗證子女人數及扣除額。P2 手機長欄名換行略密。
