# Breath & Wealth

## 題目

如果把買菸的錢拿去投資，未來會差多少？

本網站把吸菸的長期花費換算成投資的機會成本，並加入呼吸治療與公共衛生的觀點。使用對象是想了解吸菸花費，或正在考慮減菸、戒菸的人。

- 網站（Cloudflare Pages）：https://breath-and-wealth.pages.dev/
- 備用網址（GitHub Pages）：https://benewen.github.io/breath-and-wealth/

## 功能

- 首頁互動試算：調整年數、每日花費與報酬率，觀察長期複利
- 六題問卷：依菸品、花費、儲蓄、保險與目標產生個人報告
- 減量模擬：比較減少 25%、50%、75% 與完全戒除
- 名目金額與實質購買力切換
- 四種報酬率情境比較
- 包年數推估與戒菸資源
- 逐年明細、匯出 CSV、存成 PDF

## 使用方式

1. 開啟網站，按「看見另一種人生」。
2. 回答六題問卷，查看報告。
3. 拉動減量比例，或切換名目與實質金額。
4. 按「計算說明」查看公式、代入的數字與假設來源。

本機使用：下載整個專案，用瀏覽器開啟 `index.html`，不需安裝或建置。

## 五個核心計算

| 核心計算 | 公式 | 程式位置（`finance.js`） |
|---|---|---|
| 每年吸菸支出 | 首年每月支出 × 12 × (1 + 漲幅)^(n−1) | `computeMonthlyCostParts`、`simulateSeries` |
| 戒菸投資終值 | 上月資產 × (1 + r) + 本月投入，r = (1 + R)^(1/12) − 1 | `simulateSeries` |
| 目標反推月存 | 目標 × r ÷ [(1 + r)^月數 − 1] | `runFullAnalysis` |
| 實質購買力 | 名目資產 ÷ (1 + 通膨率)^年數；支出逐月折現 | `simulateSeries` |
| 目標提早時間 | 原本達標月數 − 加入戒菸資金後的達標月數 | `monthsToReachGoal` |

投入時點為每月底。報酬率為本組設定的固定情境，未計入手續費、稅負與市場波動。保費節省從完全戒除的第 1 個月起計入，結果會略為高估；減量時，主機花費只計入減量比例的一半。

## 檔案

- `index.html`：頁面內容
- `styles.css`、`cinematic-home.css`：樣式
- `finance.js`：財務試算
- `charts.js`：圖表
- `app.js`：問卷與結果頁
- `cinematic-home.js`：首頁互動
- `assets/`：圖片

## 組員分工

| 組員 | 負責項目 |
|---|---|
| 陳昀祺 | 架設網站、Excel 製作 |
| 鄒亦珊 | Excel 製作 |
| Oorja | Excel 驗算、影片與報告 |
| 劉民心 | Excel 驗算、影片與報告 |
| 朱安宥 | Excel 驗算、影片與報告 |

## 資料來源

- [衛生福利部戒菸服務合約機構數（2026/7/1）](https://mohw.gov.tw/cp-16-87064-1.html)
- [臺灣銀行新臺幣存款牌告利率（2026/1/1）](https://rate.bot.com.tw/twd/2026-01-01)
- [行政院主計總處 2025 年 12 月物價統計](https://ws.dgbas.gov.tw/001/Upload/463/relfile/10980/235723/news11412.pdf)
- 圖片：`assets/` 的 4 張圖片由 Google 的 AI 工具生成，非真實照片
- AI 協助：網站初版使用 Antigravity，最後版本由 Claude 協助修改與檢查

所有試算均為情境模擬，不構成投資建議或醫療診斷。
