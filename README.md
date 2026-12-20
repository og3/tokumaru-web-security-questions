# セキュリティ道場

静的HTML・CSS・JavaScriptで動く非公式の学習アプリです。ビルドやパッケージのインストールは不要です。初期データは○×600問、通常模試40問、書籍編四択24問です。

## GitHub Pages に置く

1. ZIPを展開し、index.html がリポジトリの直下に来るように、中身を main ブランチにコミットします。ZIPそのものはアップロードしません。
2. リポジトリの Settings → Pages で、Source に Deploy from a branch、Branch に main、フォルダーに / (root) を選んで Save を押します。
3. デプロイが終わったら Pages に表示されたURLを開きます。ファイルはすべて相対パスで読み込みます。

[GitHub の公開元設定ガイド](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

公開サイトでは、問題・正解・解説を含むJSONも誰でも取得できます。同梱の問題は模試と書籍の抜粋を参考にした非公式教材です。一般公開する場合は、公開する内容と利用条件を確認してください。元の写真、メール、個人の解答履歴は含めていません。

## ローカルで試す

Windowsでは展開先でターミナルを開き、Pythonがあれば次を実行します。

    py -m http.server 8000 --bind 127.0.0.1

macOS・Linuxでは py を python3 に置き換えます。ブラウザで http://127.0.0.1:8000/ を開きます。終了は Ctrl+C です。JSONをfetchで読むため、HTMLのダブルクリックでは動作しません。

## 問題を差し替える

通常は **questions.json だけ**をUTF-8で編集し、同じ名前で上書きします。下の例が最小構成です。実際には1テーマに3問以上あると、異なる設問で反復練習できます。

```json
{
  "version": "example-1",
  "chapters": {"3": "HTTP"},
  "topics": [
    {
      "id": "http-01",
      "course": "main",
      "chapter": 3,
      "title": "HTTPの応答",
      "prompt": "次の記述は正しいか。",
      "questions": [
        {"text": "HTTPの404はリソースの作成成功を示す。", "answer": false},
        {"text": "HTTPの201はリソースの作成成功を示す。", "answer": true}
      ],
      "explanation": "作成成功は201です。404は対象が見つからない場合などに使われます。",
      "source": "自作"
    }
  ],
  "exams": [
    {
      "course": "main",
      "topicId": "http-01",
      "question": "新規作成の成功を示すコードを選べ。",
      "choices": ["204", "201", "404", "503"],
      "answer": 2,
      "explanation": "201 Created が該当します。"
    }
  ]
}
```

- topics は○×のテーマ一覧です。id は重複不可、chapter は1〜98の整数です。chapters は章番号から表示名への対応表です。
- questions はテーマ内の問題です。answer は引用符なしの true（○）か false（×）です。prompt・explanation・source はテーマ内で共通です。問題数は可変です。1〜2問しかないテーマは全問に迷わず続けて正解すると習得扱いになります。
- exams は四択の一覧です。topicId には復習先のテーマの id を指定します。choices は異なる4つの文字列です。answer は**並べ替え前の1〜4番**です。誤りを選ぶ問題でも、選ぶべき項目の番号を指定してください。表示順は毎回変わります。
- course は main（通常）か book（書籍編）です。全章ランダムでは両方が出ます。通常模試と書籍編は独立して中断・再開できます。問題数と7割の目標値は自動計算です。四択を使わない場合は exams を空配列にできます。
- JSONにコメントや末尾の余分なカンマは使えません。文中の改行は \n、ダブルクォートは \"、バックスラッシュは \\ と書きます。HTMLタグも表示用の文字として扱います。
- 問題の入れ替え・並べ替え・正解の変更時は、version を "2" など新しい文字列にしてください。前の記録とは別枠で開始します。誤字修正だけなら変更不要です。同一versionでテーマの順序・問題数・コース構成などが変わった場合は、記録の誤対応を避けるため再初期化されることがあります。
- 変更をコミットした後、デプロイが完了したら画面を再読み込みします。読み込み時に形式を検査し、異常があればメッセージを表示します。内容や正解の妥当性は自動判定しません。

## データの保存とファイル

学習記録はブラウザのlocalStorageに保存され、GitHubには送信されません。ドメイン・配置フォルダー・version・ブラウザごとに別の記録になります。元の非公開サイトの進捗は自動移行されません。同じホストの別アプリとはブラウザの保存領域が共通なので、機密情報は保存しないでください。

- index.html は画面の枠、説明、参考資料です。教材の出典を変更する場合はフッターも更新してください。
- style.css は配色・レイアウトです。
- loader.js は問題の読み込みと形式チェックを行います。
- app.js は出題・復習・採点・保存・ピクセルアートを担当します。
- questions.json は編集用の問題データです。
- .nojekyll は静的ファイルをそのまま配信するための空ファイルです。

Node.js がある場合は公開前に次のコマンドでも形式を確認できます。正常ならテーマ数と四択の問題数が表示されます。

    node -e "const b=require('./loader.js')(require('./questions.json'));console.log(b.topics.length,b.exams.length)"
