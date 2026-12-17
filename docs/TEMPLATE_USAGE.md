# Template Usage

The default `template` pack has four lanes, eleven nodes, nine direct assertion
stages, and three forbidden paths. Its samples include one PASS run and two
intentionally failing negative runs.

## Select A Pack

Set `NEXT_PUBLIC_PROJECT_PACK_ID` in `.env.local`:

```dotenv
NEXT_PUBLIC_PROJECT_PACK_ID=template
```

Missing or unknown ids fall back to `template`. Pack-owned samples belong in
`samples/<pack-id>/node-red-exports`. To select the default samples explicitly, set
`NODE_RED_SAMPLE_EXPORT_DIR=./samples/template/node-red-exports`.
See [Directory Resolution](./NODE_RED_EXPORT_SCHEMA.md#directory-resolution)
for the complete source order.

To adapt or generate a pack, use the [Project Pack Guide](./PROJECT_PACK_GUIDE.md)
or [Project Pack Generator](./PROJECT_PACK_GENERATOR.md).

## Dashboard Controls

Select a run above the diagram, then select a node or signal to inspect it.
Cards show the node name, validation status, boundary attributes, and whether
coverage is direct or derived. Details show status and original failure messages
first; role, mappings, rules, and JSON are in expandable sections.

| Control | Use |
| --- | --- |
| About this pack | Pack description, boundary principles, and all-run counts |
| Run information | Full run id and export source |
| Routes | Change which signals are shown |
| Focus | Emphasize the selected context |
| Fullscreen canvas | Expand the diagram. Choose **Exit fullscreen** to return. |
| All signal types | Open the complete legend; the compact legend follows visible signal types |
| Snapshot | Export or import a saved diagram view |
| Print / PDF | Fit the whole diagram on page 1 and print validation details on following pages |
| Details | Reopen the selected item's details on narrow screens or in fullscreen |

Below 1280px, selection opens a details sheet. Wider screens use a side panel;
fullscreen always uses the sheet. Closing details keeps the selection and
viewport, and returns focus to the invoking control. If that control disappears
when switching to the wide layout, focus returns to the side panel.

If the browser blocks fullscreen, the diagram expands within the tab instead.
In this mode, Esc closes details or Print / PDF first. Press Esc again to exit.

PASS, FAIL, and UNKNOWN retain their meanings in negative tests. A negative-test
label describes the scenario; it does not turn an actual FAIL into a success.
Policy Check and Audit Sink derive their coverage from other nodes. A failed
source makes the derived node FAIL; incomplete coverage stays UNKNOWN.

### 日本語での操作

図の上で実行結果と表示する経路を選び、ノードや経路を押すと詳細が開きます。
失敗内容はすぐに表示され、役割やJSONは必要なときに展開できます。

「パック情報」に説明と全実行の件数、「実行情報」に実行IDと読込元をまとめています。
表示状態の保存と復元には「スナップショット」を使います。
狭い画面では詳細パネルが開きます。閉じても選択と表示位置は残り、「詳細」から開き直せます。
異常系テストでも、失敗した検証結果はFAILのまま表示します。

図の上の「キャンバスを全画面表示」で図を広げ、「全画面表示を終了」で元に戻します。
ブラウザーが全画面表示を許可しない場合は、タブ内で図が広がります。
このとき詳細や「印刷 / PDF」を開いていれば、Escでその画面だけが閉じ、もう一度押すと元の表示に戻ります。

復元時は、読み込み済みの同一IDの実行結果を優先するため、保存時と異なる結果が表示されることがあります。
一致する結果がない場合だけ、保存データを使う `snapshot-only` になります。

## Visual Snapshots

A snapshot stores the selected run and its normalized data, project pack id,
selected node or signal, signal visibility, focus setting, and viewport.
It is not a Node-RED export file. Interface language, open panels, and expanded
sections are not stored; language follows the receiving browser's preference.

Import checks the snapshot schema and project pack. Run data is resolved in this order:

1. A loaded run matching `selectedRunId`.
2. A loaded run matching `sourceRunId`.
3. The snapshot's `normalizedRun` if neither matches (`snapshot-only`).

A matched run uses its currently loaded results, not the saved results. Only
snapshot-only mode uses the embedded run data; the original export need not be available.

A saved signal is restored only if it exists and is visible under the saved
filter. Otherwise, selection
falls back to the saved valid node, a scenario node, the default node, or the
first available node. With no nodes, the inspector shows its empty state.
Node ids must belong to the pack's own definitions, not inherited object properties.

Selection recovery does not change the restored run, filters, focus setting, or
viewport. Review snapshot data before sharing it.

## Starter Flow Coverage

The [Node-RED starter](./NODE_RED_ASSERTION_TEMPLATE.md) asserts only Client Runtime.
Other default-template nodes stay UNKNOWN until assertions are added or a pack
is generated to match the exported stages.

## Print / PDF

1. Select a run, then choose **Print / PDF** above the diagram.
2. Choose A4 landscape (default) or A3 landscape and wait for preparation.
3. Choose **Print**, then your browser's **Save as PDF** destination. Match the
   paper size and landscape orientation, use 100% scale, and disable browser
   headers and footers. Check the preview before saving.

Page 1 contains the entire architecture at its defined coordinates, uniformly
scaled and centered without changing its aspect ratio. Screen width, pan, zoom,
focus and route filters do not affect the report. Very large diagrams become
small; A3 provides more room but cannot guarantee readable text at any size.

Details start on page 2: the selected run and scenario, export and generation
timestamps, assertion totals, node coverage (direct/derived), all assertions
including unmapped stages, full rules/failure messages, and report routes.
Assertion totals and node coverage are separate counts. Negative-test FAILs
remain FAIL; missing coverage stays UNKNOWN.

The report captures the effective run, pack and language when opened, including
snapshot-only data when that is the current source. It includes all pack nodes,
allowed routes and scenario-relevant forbidden routes; full-negative runs include
all forbidden routes. These are architecture definitions, not evidence that
every route was observed. Existing snapshot restoration precedence is unchanged.

Preparation waits for fonts, node measurement and stable route labels. If it
fails, choose **Retry** or **Close**. Closing or leaving printing restores the
dashboard view. A print-completion event does not confirm that a PDF was saved.
Browsers may leave fullscreen for printing; re-enter it manually if needed.

Printing runs locally in the browser using the existing graph components. No
additional package, server conversion or external PDF service is used. The
report does not append raw exports, environment variables or source-directory
paths, but authored labels and failure messages may contain sensitive data.
Review the PDF before sharing it. JSON snapshots remain the editable-view
export; Print / PDF is a separate action, not a direct PDF download or PNG export.

Chrome and Edge on Windows were checked with headless PDF printing. Native
save-dialog interaction, other browsers and operating systems are not verified.
See [Release Contents](./RELEASE_CONTENTS.md#printpdf-verification-2026-11-04).

### Export Checks

After changing graph components, coverage, translation or print styles, run
[Build And Verify](../README.md#build-and-verify). In Chrome and Edge, compare
A4/A3 PDFs from wide and narrow windows: the complete graph belongs on page 1,
details on later pages, with no blank pages or missing long-message endings.
Include negative/UNKNOWN and snapshot-only data, wide/tall coordinates, both
palettes, changed zoom, Escape, retry and repeated printing. Confirm the live
selection, filters, viewport and keyboard focus survive closing the report.

### 日本語でPDFに保存する

実行結果を選び、図の上の「印刷 / PDF」を押します。用紙をA4横またはA3横から選び、
準備が終わったら「印刷」を押してください。ブラウザーの保存先を「PDFに保存」にし、
用紙と横向きを合わせ、倍率100%・ヘッダーとフッターなしでプレビューを確認します。

構成図全体が1ページ目、検証結果の詳細が2ページ目以降に入ります。画面の大きさや
拡大率、経路の絞り込みは出力に影響しません。大きな図は文字も縮小されます。
失敗メッセージなどに機密情報が含まれていないか、共有前に確認してください。
