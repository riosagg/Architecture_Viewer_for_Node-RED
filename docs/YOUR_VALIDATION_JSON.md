# Your Validation JSON / 自分の検証結果JSON

[English](#english) / [日本語](#日本語)

## Example / サンプル

This is sample data, not the result of a real validation. Replace it with your
actual results before sharing it.

これは動作確認用の例で、実際の検証結果ではありません。共有する前に実際の結果へ置き換えてください。

```json
{
  "runId": "my-run-001",
  "flow": "My validation",
  "exportedAt": "2026-01-01T00:00:00Z",
  "assertions": [
    {
      "stage": "Assert Source Packager",
      "pass": true,
      "rule": "The package is ready.",
      "failures": []
    }
  ]
}
```

## English

1. Create `local-data/my-runs/` in the repository. Copy the example into a text
   editor and save it there as `my-run.json`, using UTF-8 without a BOM. Check
   that the filename ends in `.json`, not `.json.txt`.
2. If `.env.local` does not exist, copy `.env.example` to `.env.local`. Set or
   update these lines; keep any other settings you need:

   ```dotenv
   NEXT_PUBLIC_PROJECT_PACK_ID=template
   NODE_RED_EXPORT_DIR=./local-data/my-runs
   ```

3. Restart the app with `npm run dev` (`npm.cmd run dev` on Windows). Open its
   Local URL, select `my-run-001` in **Architecture state source**, and select
   **Source Packager** in the diagram. Its status should be PASS; expand
   **Node information** in the details to see the rule. Nodes without matching
   results remain UNKNOWN.
4. Replace the example values with your actual validation results. Use `true` or
   `false` for `pass`, and put failure messages in `failures` when relevant.
   Give each run a distinct `runId` and its actual `exportedAt` timestamp.
   After saving changes, reload the browser.

For an existing JSON with different names, copy each check into an object in
`assertions`: put its name in `stage`, its result in `pass`, and its description
in `rule`. For example, convert `status: "FAIL"` to `pass: false` and put the
reason in `failures` as an array of strings.

The example's `stage` matches `directAssertionStage: "Assert Source Packager"`
in the template pack. Matching ignores letter case; changing the name without
updating the pack leaves the node UNKNOWN. For your own diagram, generate or
edit a pack and match each direct node's `directAssertionStage` to its JSON
`stage`. See the [project pack guide](./PROJECT_PACK_GUIDE.md) and
[generator guide](./PROJECT_PACK_GENERATOR.md).

Keep real reports outside the repository when possible; `local-data/` is ignored
by Git, but already tracked files remain tracked. Existing JSON with different
field names may need conversion. See the [export schema](./NODE_RED_EXPORT_SCHEMA.md)
for accepted formats and loading limits.

## 日本語

1. リポジトリ内に `local-data/my-runs/` フォルダーを作ります。上の例をテキストエディターにコピーし、
   `my-run.json` としてそのフォルダーに保存します。文字コードはBOMなしのUTF-8にし、拡張子が
   `.json.txt` ではなく `.json` であることを確認してください。
2. `.env.local` がなければ `.env.example` をコピーして作成します。次の行を設定または変更し、
   必要な他の設定は残してください。

   ```dotenv
   NEXT_PUBLIC_PROJECT_PACK_ID=template
   NODE_RED_EXPORT_DIR=./local-data/my-runs
   ```

3. アプリを `npm.cmd run dev`（macOS / Linuxでは `npm run dev`）で再起動します。
   表示されたLocal URLを開き、「表示する実行結果」で `my-run-001` を選びます。
   構成図の「入力パッケージャー」がPASSになっていることを確認し、選択して詳細の「役割・検証情報」を開くと、検証ルールを確認できます。
   対応する結果のないノードはUNKNOWNのままです。
4. 例の値を実際の検証結果に置き換えます。`pass` には `true` または `false` を指定し、
   失敗時には必要に応じて `failures` に理由を入れます。`runId` は実行ごとに変え、
   `exportedAt` には実際の出力日時を指定してください。保存後はブラウザーを再読み込みします。

既存JSONの項目名が異なる場合は、検証項目ごとに `assertions` 内のオブジェクトを作り、
名前を `stage`、結果を `pass`、検証内容を `rule` に移します。例えば `status: "FAIL"` は
`pass: false` にし、失敗理由を `failures` に文字列の配列として入れます。

この例の `stage` は、テンプレートの `directAssertionStage: "Assert Source Packager"` と対応します。
大文字・小文字の違いは区別しません。パックを変更せずに名前だけを変えると、ノードはUNKNOWNになります。
自分の構成図ではパックを生成または編集し、各直接ノードの `directAssertionStage` をJSONの
`stage` に合わせてください。[パックの作成方法](./PROJECT_PACK_GUIDE.md)と
[下書きの生成方法](./PROJECT_PACK_GENERATOR.md)も参照できます。

実データは、できるだけリポジトリ外に保存してください。`local-data/` はGitの除外対象ですが、
追跡済みのファイルは除外されません。既存JSONの項目名が異なる場合は変換が必要なことがあります。
対応形式と読込上限は[エクスポート仕様](./NODE_RED_EXPORT_SCHEMA.md)を参照してください。
