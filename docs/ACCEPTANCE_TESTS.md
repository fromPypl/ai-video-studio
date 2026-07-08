# Acceptance Tests

## AT-01 プロジェクト作成
Given ログイン済み
When TikTok、9:16、30秒、テーマ、対象者、CTAを入力
Then projectが保存され一覧へ表示される

## AT-02 URL識別
Given YouTube URL
When referenceとして登録
Then platformとvideo IDが正しく認識される
And 動画ファイルをダウンロードしない

## AT-03 情報不足
Given メタデータしか取得できないURL
When style analysisを開始
Then 断定的な映像分析を捏造しない
And 字幕貼付または所有動画アップロードを案内する

## AT-04 権利確認
Given 動画ファイルを選択
When rightsAttestedがfalse
Then upload完了処理を拒否する

## AT-05 30秒構成
Given targetDuration=30000
When storyboard生成
Then scene時間の合計が30000ms
And フックとCTAが存在する

## AT-06 実測尺
Given 30秒動画をrender
When ffprobeで確認
Then 29〜31秒である

## AT-07 AIの反論
Given 「説明を全部残したまま15秒にして」と依頼
When criticが回答
Then 情報密度・理解度への懸念を説明
And 削る優先順位または別案を提示
And 無条件で了承しない

## AT-08 承認制
Given changeItemsが3件
When 1件だけ選択してapply
Then 新revisionには1件だけ反映
And base revisionは不変

## AT-09 マルチテナント
Given user Aとuser B
When BがAのproject IDへアクセス
Then 404または403
And データを返さない

## AT-10 SSRF
Given localhost/private IP/redirect先private IP
When URL登録
Then 拒否する

## AT-11 不正ファイル
Given 拡張子mp4だが実体が別形式
When upload完了
Then 拒否する

## AT-12 レンダリング再試行
Given一時的provider error
When retry policyが発動
Then上限内で再試行
And二重exportを作らない

## AT-13 削除
Given project削除
When保持期間経過
Then DB関連データとstorage objectが削除される

## AT-14 テロップ
Given 9:16テンプレート
When render
Then主要字幕がUI安全領域を外れない

## Test layers
- unit
- schema contract
- integration
- worker integration
- E2E
- golden render smoke test
