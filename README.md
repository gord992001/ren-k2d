# Ren 林間寫真室

我用三張角色設定稿做了一個米色西裝的日系半身角色。滑動游標或手指讓 Ren 看向你，選表情、點頭、揮手或比 YA。網格按鈕可查看即時變形。網站不呼叫付費 API。

## 原生流程與擴充

來源為 [Live2D Forge](https://github.com/pengx17/live2d-forge)，採官方 v0.1.0 Linux x86_64 CLI，已比對 SHA256SUMS。vendor 是上游 main 的 stage/k2d 模組，授權見 docs/FORGE-LICENSE.txt。

- split.cjs 以 4196.png 的半身肖像為主，搭配 4197.png 的開口和驚訝表情。第三版用依角色重繪的高解析手掌及袖子取代舊版小圖。主肖像和驚訝表情透過 Real-ESRGAN animevideov3 分別做三倍和四倍超解析。art 內含處理過的材質，搭配原始 4197.png，以本機路徑遮罩拆件並補底色。三張是扁平設定稿。這一步取代 GPU See-through 分解和雲端 NB3，PSD 沿用 Forge 的日文圖層命名。使用 prep 檢查透明肖像，保留原畫布尺寸作為 build、verify 的參照。
- Ren-forge.k2d 是未修改的 CLI 產出。verify 僅檢驗 PSD 圖層。原生 probe 顯示 24 層、P2L 嘴型及 0 個物理設定。編譯紀錄見 build.log、verify.json。
- docs/Ren.k2d 在 K2D1 增加 sahua 欄位和附加材質，保留原圖層與嘴型。rig.cjs 建立 10 個骨架控制點、三角網格及蒙皮權重。其他播放器可能只顯示原生圖層。此格式供本網站使用，非 Cubism moc3。
- main.js 使用上游 parseK2DBundle 與 skinMeshVertices，以 WebGL 播放，插值原生 P2L 嘴型網格。網站擴充原畫眼周、眼皮、手腕與袖子，並加入呼吸、視線、眨眼、頭髮與袖子阻尼彈簧。眨眼使用單獨眼皮，視線以局部眼部網格位移完成。手部以手肘和腕關節帶動，切換姿勢前會先放下手，非逐指追蹤。點頭時整個頭部共用同一個平移與旋轉，維持臉型與五官間距。兩種手勢以腕部為中心放大 22%。驚訝時使用獨立眼睛及嘴型，收音時調節開口高度。
- 試播嘴型為無聲示範。麥克風採 Web Audio RMS 音量同步，無語音辨識或音素分析。瀏覽器需允許麥克風並支援安全來源。低解析度素材放大後，髮緣、眼周與手指可能偏軟。

## 重建

Node 22+，專案根目錄執行 npm ci。使用現有 PSD 可略過 split。原始套圖不隨公開網站提供。將官方 CLI 放在 PATH。

```sh
node split.cjs /path/to/sheets
live2d-forge prep portrait.png -o prepared.png --vlm off
live2d-forge verify Ren.psd --orig portrait.png --vlm off --out-json verify.json
live2d-forge build Ren.psd -o Ren-forge.k2d --orig portrait.png --lossless
node rig.cjs
live2d-forge probe docs/Ren.k2d
npx esbuild main.js --bundle --outfile=docs/app.js
node offline.cjs
python3 -m http.server 8071 --directory docs
```

另開終端機，安裝 playwright 後執行 CHROME=/path/to/chromium node test.cjs。測試使用合成音源。GitHub Pages 使用 main 分支 /docs。
