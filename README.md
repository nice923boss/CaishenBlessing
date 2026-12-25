# 財神殿：線上祈福

第一人稱 3D 神殿，全部用 three.js 程式碼畫出（沒有外部模型或貼圖檔）。走到財神爺前、加入 LINE 好友、投下元寶，就會播放 60 秒動畫，最後得到一張籤詩。

網址：https://nice923boss.github.io/CaishenBlessing/

## 操作

| | 電腦 | 手機 |
|---|---|---|
| 走動 | 方向鍵或 WASD | 左下角搖桿 |
| 環顧 | 點一下畫面後移動滑鼠 | 轉動手機，或在畫面上拖曳 |
| 直接前往 | 「帶我到財神爺前」 | 「帶我到財神爺前」 |
| 加入好友 | 用手機掃 QR Code，再按「我已加入」 | 按鈕直接開啟 LINE，回來後自動開演 |

需要 iOS 16.4、Chrome 111 以上的瀏覽器。

## 限制

- 網頁無法得知訪客是否真的加入 LINE 好友，按了按鈕就會開演。要能查證，需另外申請 LINE Login channel 並架設後端。
- 在 LINE 裡分享時，網址後面加 `?openExternalBrowser=1`，會改用 Safari 或 Chrome 開啟，體驗較完整。

## 本機預覽

安裝 [Node.js](https://nodejs.org/) 24 以上，雙擊 `start.bat`，或執行 `npm start` 後開啟 http://localhost:8810/ 。直接雙擊 `index.html` 無法執行。

## 修改

| 要改的內容 | 檔案 |
|---|---|
| LINE 連結 | `public/index.html`（兩處），並重做 `public/img/line-qr.svg` |
| 籤詩 | `public/js/blessings.js` |
| 動畫時間表 | `public/js/show/script.js` |
| 運鏡 | `public/js/show/rail.js` |

- 改了畫面文字後，要重建字型：`python tools/build_fonts.py`（字型只收錄用到的字）。
- 改了神殿的形狀或燈光後，要重新烘焙：`node tools/build_world.mjs`。
- 推送到 `main` 會自動重新部署 `public` 資料夾。

## 授權

- three.js：MIT。Yuji Boku、Noto Serif TC：SIL OFL 1.1，授權文字在 `public/fonts`。
- `public/audio` 為混音成品，素材授權屬原作者，請勿單獨取出再利用。
