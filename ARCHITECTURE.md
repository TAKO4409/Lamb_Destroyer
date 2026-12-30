# 紫毛小羊大暴走 · 第一輪開發

正式基準為 main 的 1c9f8078bef9eb2da8cd84c83a53710b3c40fcec。index.html 目前只有 Three.js r160 雙 CDN、地面、格線、方塊、球體與拖曳鏡頭。Pages 在推送 main 或手動觸發時部署根目錄。保留此頁作為載入對照。

## 模組和資料流

| 路徑 | 負責與進度 |
|---|---|
| src/core/state.mjs | GPT 已建立純狀態轉移 advance(state,event,remaining) |
| src/input/controller.mjs | GPT 已建立鍵盤與觸控訊號合併器 |
| tests/core.test.mjs | node --test，使用替身隔離向量計算 |
| src/utils/inputMath.mjs | DS-001 待交付 |
| src/ui/controls.mjs | CL-001 待交付 |
| src/main.mjs、src/scene/ | GPT 下一階段接入渲染、角色與鏡頭 |
| src/logic/ | 後續傷害、分數、升級，暫不開發 |

由入口建立 input = createController(normalizeMovement)，再呼叫 mountControls(root, input)。root 是獨立覆蓋層。每幀只讀一次 input.read()，得到 {x,y,ram,sprint}。右與下為正，鍵盤有方向時優先，衝撞只消耗一次。場景將方向轉為相機相對座標。鏡頭僅接收畫布上開始的單一 pointerId，取消、失焦、失去捕捉時釋放。卸載時先清理 UI 再 input.dispose()。

## 回合規則

loading → ready → explore。失敗走 fail → error → retry → loading。
explore 收到有效命中 hit 才進 flight，landed 進 settle。結算一次後送 finish 和剩餘可破壞物件數。大於零回 explore，保留已破壞狀態並換狗。零進 cleared，玩家按 restart 才刷新。地形道路固定，部分物件種類、位置、數量隨機，保留四項升級。狀態機只決定階段，資料保存與刷新由入口負責。未摧毀物件跨回合耐久規則待定。

## 交接規範

按 docs/tasks 下對應的四欄任務包工作。僅回傳成果，不推送。GPT 整合前比對基準、檢查接口與驗收範例，再執行 node --test 和瀏覽器測試。Gemini 回報邊界風險，製作人用 iPhone 橫向確認。未執行的測試一律標示未測。
