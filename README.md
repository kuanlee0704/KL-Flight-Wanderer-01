# ✈ Flight Wanderer

在瀏覽器裡模擬搭飛機：在 3D 地球上選機場、領登機證、沿大圓航線飛行，抵達後蓋入境章。
純前端、免 API Key、可部署在 GitHub Pages。

## 開發

```bash
npm install
npm run dev      # 本機開發 http://localhost:5173
npm test         # flightMath 單元測試
npm run build    # 輸出到 dist/
```

## 部署到 GitHub Pages

1. 在 GitHub 建立 repo，推送程式碼到 `main` 分支。
2. Repo → **Settings → Pages → Build and deployment → Source** 選 **GitHub Actions**。
3. 之後每次 push 到 `main`，`.github/workflows/deploy.yml` 會自動建置並發佈。
4. 網址為 `https://<帳號>.github.io/<repo 名稱>/`。

`vite.config.js` 使用 `base: './'`（相對路徑），專案頁與自訂網域都能正常載入貼圖與資料。
程式裡讀取資源請用 `import.meta.env.BASE_URL`，不要寫以 `/` 開頭的絕對路徑。

## 結構

```
src/
├── App.jsx                 狀態機：SELECTING → BOARDING → FLYING → ARRIVED
├── components/
│   ├── GlobeView.jsx       3D 地球、機場、航線、飛機模型
│   ├── RoutePanel.jsx      選航線、倍率
│   ├── BoardingPassUI.jsx  登機證
│   ├── FlightHUD.jsx       高度／速度／剩餘距離與時間
│   ├── ArrivedCard.jsx     抵達入境章
│   └── PassportModal.jsx   護照（飛行紀錄）
├── window/                 靠窗視角：skyModel（天色）、scene（Canvas 繪製）、groundSampler（取樣貼圖地貌）
├── game/                   ticket.js 產生登機證；passport.js 存 localStorage
└── utils/
    ├── flightMath.js       Haversine、球面插值、高度曲線（有單元測試）
    ├── sun.js              太陽高度角／方位、日出日落時刻搜尋（有單元測試）
    ├── sound.js            Web Audio 即時合成：安全帶提示音、引擎噪音
    └── format.js
scripts/build-airports.mjs  由 OpenFlights 資料重新產生 public/data/airports.json
```

## 重新產生機場資料

```bash
curl -O https://raw.githubusercontent.com/jpatokal/openflights/master/data/airports.dat
curl -O https://raw.githubusercontent.com/jpatokal/openflights/master/data/routes.dat
node scripts/build-airports.mjs airports.dat routes.dat 600   # 保留航線最多的 600 個機場
```

## 資料與授權來源

- 地球貼圖：NASA Blue Marble（經由 three-globe 範例資源取得）
- 機場資料：[OpenFlights](https://openflights.org/data.html)，ODbL 授權，需保留來源標註
- 3D：Three.js、globe.gl

## 路線圖

- [x] v0.1–0.3 專案骨架、自動部署、選航線、大圓航線飛行、登機證、護照章
- [x] v0.4 靠窗視角（雲層視差、遮陽板）、依太陽位置變化的天色、出發時段（日出前／日落前依當天實際時間計算）
- [ ] v0.5 2D 俯視航線圖、地圖樣式切換（衛星／手繪地形／線稿）
- [ ] v0.6 里程解鎖、成就、窗外地標發現、飛行中途存檔
