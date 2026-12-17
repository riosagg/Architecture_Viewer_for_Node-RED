# Customize The Appearance

Edit `src/styles/theme-overrides.css` to change colors, fonts, spacing, corners,
and shadows without changing React components or Node-RED validation logic.

## Theme Files

| File | Role |
| --- | --- |
| `src/styles/theme.css` | Default theme and standard shadcn/ui tokens |
| `src/styles/theme-overrides.css` | User overrides, loaded after the defaults |
| `src/styles/themes/light.css` | Optional light palette |
| `src/app/globals.css` | Tailwind bindings and shared base rules |

Keep customizations in the override file to reduce conflicts with template updates.
CSS changes refresh during development; production needs a rebuild and redeploy.

## Change Values

Add overrides such as:

```css
:root {
  --theme-accent: #f9b875;
  --theme-accent-text: #ffead3;
  --theme-font-sans: Georgia, serif;
  --theme-font-size: 16px;
  --theme-page-width: 1500px;
  --theme-inspector-width: 340px;
  --radius: 0.375rem;
}
```

To use the light palette, uncomment this line at the top of the override file:

```css
@import "./themes/light.css";
```

Put further overrides after the import. Remove it to return to the default theme.
Check text contrast and keep PASS, FAIL, and UNKNOWN distinguishable by their
labels, not color alone.

## Main Tokens

| Purpose | Variables |
| --- | --- |
| Page and panels | `--theme-page`, `--theme-panel`, `--theme-inspector` |
| Diagram surfaces | `--theme-viewport`, `--theme-node`, `--theme-lane`, `--theme-node-hover` |
| Text | `--theme-heading`, `--theme-body`, `--theme-muted`, `--theme-subtle` |
| Selection and focus | `--theme-accent`, `--theme-accent-fill`, `--theme-on-accent` |
| Validation states | `--theme-success*`, `--theme-danger*`, `--theme-warning*` |
| Fonts | `--theme-font-sans`, `--theme-font-mono`, `--theme-font-size` |
| Native controls and scrollbars | `--theme-color-scheme` (`dark` or `light`) |
| Spacing and width | `--theme-spacing`, `--theme-page-width`, `--theme-inspector-width` |
| Corners | `--radius`, `--theme-radius-lane` |
| Shadows and diagram texture | `--theme-shadow-*`, `--theme-grid`, `--theme-canvas-sheen` |
| Arrowheads | `--theme-edge-marker` (allowed), `--signal-forbidden` (forbidden) |
| Signal colors | `--signal-content`, `--signal-control`, `--signal-assertion`, `--signal-policy`, `--signal-delivery`, `--signal-payment`, `--signal-entitlement`, `--signal-key`, `--signal-relay`, `--signal-forbidden` |
| Line styles | `--theme-edge-width*` and `--signal-*-dash`, including `--signal-control-dash` and `--signal-forbidden-dash` |

Edges and the SVG legend share colors, widths, and dash arrays through
`src/lib/signal-style.mjs`. Content flow stays solid; selected and related edges
use their respective width tokens.

Lane accents also use signal variables. Existing `bg-cyan-300`, `bg-sky-300`,
`bg-indigo-300`, `bg-emerald-300`, `bg-violet-300`, and `bg-amber-300` accents
remain themed. New packs can use semantic `accentClass` values such as
`bg-signal-content` or `bg-signal-policy`.

Reusable shadcn/ui components use standard tokens such as `--background`,
`--foreground`, `--primary`, `--border`, and `--radius`.

`src/styles/ui-variants.css` provides the state/orientation variants used by the
copied UI components. Keep these definitions when changing themes. The build
does not require the shadcn CLI; adding upstream components may require reviewing
their CSS needs rather than reintroducing `shadcn/tailwind.css`.

## Component Overrides

Use the component hooks for changes beyond tokens:

```css
[data-slot="architecture-dashboard"] {
  border-style: dashed;
}

[data-slot="inspector-panel"] {
  box-shadow: none;
}

/* Put the inspector below the diagram on wide screens too. */
[data-slot="architecture-layout"] {
  grid-template-columns: minmax(0, 1fr);
}
```

Other `data-slot` hooks are `architecture-toolbar`, `architecture-canvas`,
`architecture-node`, `architecture-inspector` (shared detail content),
`canvas-actions`, `signal-legend`, and `architecture-signal`.
The details sheet uses `[data-panel="architecture-details"]`; the desktop frame
uses `inspector-panel` at widths of 1280px or more. Page hooks are
`.architecture-page` and `.architecture-page-content`.

## Layout And Validation

Node positions and widths, lane geometry, edge routing, and assertion mappings
belong in the project pack and canvas code, not theme tokens. After large font or
spacing changes, check node labels, diagram handles, narrow screens, fullscreen,
and snapshot import/export.

## Print Palette

Print / PDF uses a white surface and dedicated text/status colors in
`src/styles/architecture-print.css`. Shared signal colors, node typography and
spacing still follow the theme. Verify an actual PDF after changing them.

## 日本語での使い方

`src/styles/theme-overrides.css` で配色・字体・余白・角丸・影を変更します。
明るい配色にするには、同ファイルの `@import "./themes/light.css";` のコメントを外します。
本番環境では、変更後に再ビルドと再デプロイが必要です。

ノードの位置や接続、検証結果との対応付けは構成定義（project pack）側で管理します。
