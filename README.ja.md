# Architecture Viewer for Node-RED

[English](./README.md) / [日本語](./README.ja.md)

Architecture Viewerは独立したプロジェクトで、Node-REDおよびOpenJS Foundationによる公式の製品ではありません。
Node-REDはOpenJS Foundationの商標です。

Node-REDの検証結果を構成図に重ね、ノードごとのPASS / FAIL / UNKNOWNを確認するアプリです。
ノードの詳細を開くと、対応する検証ルールや失敗内容を読めます。
検証を実行するのはNode-REDで、このNext.jsアプリは保存済みの結果を表示します。

![ダークモードで全画面表示した同梱サンプル。4つのレーンと11ノードが並び、リレーメッシュに意図したFAILを表示しています。](./docs/images/sample-dark-ja.png)

同梱の異常系サンプルをダークモードで全画面表示しています。リレーメッシュのFAILは意図した検証結果です。

サンプルを同梱しています。[まずはサンプルを試す](#起動)だけなら、Node-REDやDockerの起動は不要です。

## 自動図解ツールとの違い

ソースコードから関数の呼び出し関係やファイル間の依存関係を知りたい場合は、コードを解析する図解ツールが適しています。
このアプリは定義した構成図と検証結果を対応付けて確認するために使います。

構成図は手作業で定義するか、検証結果から下書きを生成して調整します。
ソースコード全体の解析や、実際のNode-REDの接続を自動で復元する機能はありません。
図に載せる処理の役割、データを扱う範囲、許可・禁止する経路は利用者が決めます。

## このアプリが役立つ場面

| やりたいこと | このアプリでの確認・共有方法 |
| --- | --- |
| 設計をレビューする | 処理の役割、データを扱う範囲、許可・禁止する経路と検証結果を一緒に確認できます。 |
| 失敗した検証を調べる | ノードの詳細で検証ルールと失敗内容を確認できます。PASSは合格、FAILは失敗、UNKNOWNは結果や対応付けが不足して状態を判断できないことを示します。 |
| 正常系と異常系を確認する | 図の配置を保ったまま、保存済みの実行結果を切り替えられます。実行結果の差分を自動で抽出する機能ではありません。 |
| 結果を説明・共有する | Node-REDの管理画面を共有せず、[印刷 / PDF](./docs/TEMPLATE_USAGE.md#日本語でpdfに保存する)で図全体と検証結果を保存できます。表示状態はスナップショットJSONでも保存できます。 |

経路や参照できるデータの定義は設計を説明するもので、通信やアクセスを制御するものではありません。
表示する結果はNode-REDで用意した検証項目に基づきます。このアプリが独自に安全性を判定するわけではありません。

## 起動

### 1. Node.jsを用意する

サポート中のLTS版の[Node.js](https://nodejs.org/en/download)（22.12以降）を、npmを含めてインストールします。
インストール後はターミナルを開き直してください。

### 2. ソースを取得してフォルダーを開く

このリポジトリのGitHubページで **Code > Download ZIP** を選び、ZIPを展開します。
展開先で `package.json` と `package-lock.json` があるフォルダーを開いてください。
ZIPの中や、その一つ上のフォルダーでは実行しません。Gitのインストールは不要です。

Windowsではそのフォルダーをエクスプローラーで開き、アドレスバーに `powershell` と入力してEnterを押します。
macOS/Linuxではターミナルで `cd "<project-folder>"` を実行します。
`<project-folder>` は、展開先のプロジェクトフォルダーのパスに置き換えてください。

### 3. 依存パッケージをインストールして起動する

次のコマンドを1行ずつ実行します。最初の2行でNode.jsとnpmが使えることを確認してください。
Node.jsは上記のバージョン条件を満たす必要があります。
インストールにはインターネット接続が必要です。`install` が終わって入力待ちに戻ったら、最後の行を実行します。

**Windows PowerShell**

```powershell
node --version
npm.cmd --version
npm.cmd install
npm.cmd run dev
```

**macOS / Linux**

```bash
node --version
npm --version
npm install
npm run dev
```

同梱サンプルを試す段階では、`.env.local` の作成やNode-REDの設定は不要です。

### 4. ブラウザーで表示を確認する

ターミナルは開いたままにします。`Ready` と表示されたら、**Local** 欄のURLをブラウザーで開いてください。
通常は [http://127.0.0.1:3000](http://127.0.0.1:3000) です。3000番ポートが使用中なら別のポートが
選ばれることがあるので、ターミナルに表示されたURLを使います。
初回の表示は、開発用ファイルのコンパイルで時間がかかる場合があります。

構成図が表示され、実行結果の選択欄に3件のサンプルがあれば起動完了です。
既定の `template` パックでは `samples/template/node-red-exports` にある正常系1件と、意図的に失敗させた異常系2件を表示します。
異常系のFAILはインストールの失敗ではありません。

画面上部の「Language / 言語」で日本語に切り替えられます。
経路の絞り込み、全画面表示、スナップショット、印刷 / PDFの操作は [Template Usage](./docs/TEMPLATE_USAGE.md#日本語での操作) を参照してください。

終了するにはターミナルで **Ctrl+C** を押します。Windowsでバッチジョブの終了確認（`Y/N`）が
出たら `Y` を入力してください。次回は同じフォルダーでターミナルを開き、使っているOSの
`dev` コマンドを再実行します。再インストールは不要です。
`dev` と `start` は既定で `127.0.0.1` で待ち受けます。APIに認証はないため、
適切なアクセス制御なしにネットワークへ公開しないでください。この手順は公開用ではありません。

### 起動できないとき

| 症状 | 対処 |
| --- | --- |
| `node` やnpmが認識されない | npmを含めてNode.jsをインストールし、ターミナルを開き直します。 |
| PowerShellで `npm.ps1` を読み込めないと言われる | 上記の `npm.cmd` を使います。実行ポリシーの変更は不要です。 |
| `ENOENT` / `package.json` を開けない | 展開先の `package.json` があるフォルダーでターミナルを開き直します。 |
| `EBADENGINE` / Node.jsのバージョンが非対応 | 最低バージョンを満たすサポート中のLTS版に更新し、ターミナルを開き直してインストールをやり直します。 |
| ブラウザーで接続できない | `dev` を動かしたまま `Ready` を待ち、**Local** 欄のURLとポート番号を確認します。 |

## 自分の検証結果を表示する

サンプルを試すだけなら設定は不要です。自分の結果を表示するには、検証結果JSONを用意し、構成図の設定と読込先を指定します。

### 1. 検証結果JSONを用意する

このアプリは `assertionReport` など、検証項目とその結果を含むJSONを読み込みます。
Node-REDエディターから書き出すフローJSONとは別の形式です。フローJSONを検証結果として読み込むことはできません。

ファイルごとの用途は次のとおりです。

| ファイル | 用途 |
| --- | --- |
| 検証結果JSON | Node-REDのフローが出力した検証項目とその結果 |
| 構成図の設定（project pack） | ノードをまとめるレーン、ノードの位置、経路、検証項目との対応付け |
| スナップショットJSON | 構成図の表示状態と、その時点の検証結果 |

対応するJSONを出力するフローがない場合は、
[Node-REDの検証テンプレート](./docs/NODE_RED_ASSERTION_TEMPLATE.md)を利用できます。
小さなJSONを保存して表示する手順は、[自分の検証結果JSON](./docs/YOUR_VALIDATION_JSON.md#日本語)を参照してください。

リポジトリの外に `../node-red-exports` などのフォルダーを作り、対応する検証結果JSONを入れてください。
リポジトリ内に置く必要がある場合は、Gitの除外対象である `local-data/` を使えます。
除外設定は追跡済みのファイルには適用されないため、公開前に追跡ファイルと履歴を確認してください。

### 2. 構成図の設定を作る

構成図の設定（project pack）では、図に表示する内容と検証項目の対応付けを定義します。
上で用意した検証結果から下書きを生成できます。Windows PowerShellで次を実行してください。

```powershell
npm.cmd run generate:pack -- --id my-project --name "My Project" --exports ..\node-red-exports
```

生成後はレーン、ノードの役割、参照できるデータ、許可・禁止する経路、異常系シナリオを実際のフローに合わせて確認してください。
生成される経路は仮の接続で、実際の接続を復元したものではありません。
登録と再生成の手順は [Project Pack Generator](./docs/PROJECT_PACK_GENERATOR.md) にあります。
生成されたパックには検証結果由来の名前などが含まれることがあります。コミットや共有の前に内容を確認してください。

手作業で作る場合は `src/project-packs/template` を複製し、
[Project Pack Guide](./docs/PROJECT_PACK_GUIDE.md) に沿って調整します。
小規模な生成例として、専用サンプル付きの `generator-demo` パックも同梱しています。

### 3. 読込先を設定する

[.env.example](./.env.example) を `.env.local` にコピーし、使用するパックと読込先を設定します。以下は上記の `my-project` を使う場合の例です。

```dotenv
NEXT_PUBLIC_PROJECT_PACK_ID=my-project
NODE_RED_EXPORT_DIR=../node-red-exports
NODE_RED_SAMPLE_EXPORT_DIR=
```

生成したパックのIDと検証結果の保存先に合わせて設定し、開発サーバーを停止して起動し直してください。
ファイルを読むのは `/api/runs` のサーバー側だけです。相対パスはプロジェクトのルートフォルダーを基準にします。
読込先の優先順位と件数制限は [Directory Resolution](./docs/NODE_RED_EXPORT_SCHEMA.md#directory-resolution) を参照してください。

## ガイド

| やりたいこと | 参照先 |
| --- | --- |
| 画面を操作し、表示状態の保存や印刷をする | [Template Usage](./docs/TEMPLATE_USAGE.md) |
| 構成図の設定を作る・変更する | [Project Pack Guide](./docs/PROJECT_PACK_GUIDE.md) |
| 検証結果から構成図の下書きを生成する | [Project Pack Generator](./docs/PROJECT_PACK_GENERATOR.md) |
| 読み込み可能なJSONを出力する | [Export Schema](./docs/NODE_RED_EXPORT_SCHEMA.md) |
| Node-REDのサンプルフローを使う | [Assertion Template](./docs/NODE_RED_ASSERTION_TEMPLATE.md) |
| 翻訳を追加する | [Interface Languages](./docs/I18N.md#日本語での使い方) |
| 配色・字体・余白を変える | [Theming](./docs/THEMING.md#日本語での使い方) |
| 公開するファイルを確認する | [Release Contents](./docs/RELEASE_CONTENTS.md) |

## 検証

Windows PowerShellでは、以下の `npm` を `npm.cmd` に置き換えて実行してください。

```bash
npm test
npm run lint
npm run typecheck
npm run build
npm run test:integration
```

統合テストはビルド後に実行してください。専用のローカル本番サーバーを起動します。
単体テストは一時フォルダーを使うため、リポジトリのパックを上書きしません。

lintはOxlintと補完チェックを実行します。検査範囲とReact Compilerの設定に関する制約は
[Lint Compatibility](./docs/RELEASE_CONTENTS.md#lint-compatibility)を参照してください。

GitHubテンプレートとして配布し、npmには公開しません。`package.json` の `private: true` は維持してください。

## セキュリティ

- Node-REDの管理画面・管理APIを公開しないでください。
- エクスポートの読込と `fs` / `path` の利用はサーバー側に限定します。
- `.env.local`、認証情報、個人の環境に依存するパスをコミットしないでください。
- スナップショットの保存・読込と印刷 / PDFの作成はブラウザー内で行います。検証結果JSON、スナップショット、PDFを共有する前に、機密情報が含まれていないか確認してください。

詳しくは [SECURITY.md](./SECURITY.md) を参照してください。

## ライセンス

MIT

## サードパーティ通知

依存パッケージのライセンスについては [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) を参照してください。
