# GPT-2F｜地圖整合與通關判定

TAKO4409/Lamb_Destroyer · dev/economy-2c1 · bc006e8d5aa270b7f9a009a7ab4f386ad0f5d123

## 1. 目標檔名

src/main.mjs、scene.mjs、logic/destruction.mjs、roundTracker.mjs、scoreSystem.mjs、dogFlight.mjs、spawn.mjs、rescue.mjs、測試與相關模組。

## 2. 輸入與輸出規格

共用同一份地形渲染與物理採樣。羊探索走跑、狗落地滑行套用 DS 參數，滑行跨地表時分段，命中時間搜尋與實際推進使用同一段減速度。將破壞紀錄與必清計數分離，HUD、結算、finish、重試皆共用 requiredForClear，維持單次入帳。場景支援農機、建築、植被與地表批次渲染。測試 64 及 96 m 尺寸、密度、找狗距離與手機效能後再定案。

## 3. 明確禁止事項

不重生已破壞物件、不改現有升級、音效與正式美術暫緩。

## 4. 驗收範例

1. 30/60/120 FPS 跨地表滑行與反彈無穿牆。2. 最後必清與選配植被同回合摧毀只結算一次；刷新保留升級。
