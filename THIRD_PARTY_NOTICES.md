# Third-Party Notices

This project uses open-source packages from the npm ecosystem.

This repository does not vendor `node_modules`. Users install dependencies through npm in their own environment.

## Dependency Scope

The following examples follow the manifest and lockfile dependency categories:

| Scope | Examples |
| --- | --- |
| Production dependency tree | Next.js / React, React Flow (`@xyflow/react`), Radix UI, Lucide Icons, `sharp` platform packages, `caniuse-lite` |
| Build and development | Tailwind CSS / PostCSS, TypeScript, Oxlint; transitive packages such as `lightningcss` and its platform bindings |

UI state/orientation variants are maintained in `src/styles/ui-variants.css`.
The build does not require the shadcn CLI. Copied or adapted UI source and CSS
are covered by the upstream notice below.

## License Overview

Most dependency licenses are permissive, including MIT, ISC, Apache-2.0,
BSD-3-Clause and 0BSD.

Additional terms in the resolved dependency tree include:

| License | Examples | Dependency scope |
| --- | --- | --- |
| `Apache-2.0 AND LGPL-3.0-or-later` | `sharp` native platform packages | Production, platform-dependent |
| `CC-BY-4.0` | `caniuse-lite` | Production |
| `MPL-2.0` | `lightningcss` and its native platform packages | Build and development |

Other sharp platform packages in the lockfile use `LGPL-3.0-or-later` alone or
`Apache-2.0 AND LGPL-3.0-or-later AND MIT`. Review the packages and license texts
for the actual target platform.

## Inspect Installed Licenses

With dependencies installed, including development dependencies, inspect the
full tree (build and development included):

```bash
npx license-checker --summary --excludePrivatePackages
```

Inspect production dependencies separately:

```bash
npx license-checker --production --summary --excludePrivatePackages
```

These summaries reflect the installed tree for the current platform, not every
optional package in the lockfile. They are an inventory aid, not a substitute
for the applicable license texts.

If you redistribute this project together with `node_modules`, Docker images,
desktop binaries, or other packaged artifacts, review the files actually
distributed and include the applicable third-party license texts and notices.
A build/development classification alone does not determine the requirements
for generated or bundled output.

## Copied UI Source: shadcn/ui

Components in [src/components/ui/](./src/components/ui/) and the state variants in
[src/styles/ui-variants.css](./src/styles/ui-variants.css) include code copied or
adapted from [shadcn/ui](https://github.com/shadcn-ui/ui). Some components have
been modified for this template. The following [upstream MIT license](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md)
applies to those copied or adapted portions, independently of whether
`node_modules` is distributed.

```text
MIT License

Copyright (c) 2023 shadcn

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Screenshots: Lucide And Feather Icons

The screenshots in [docs/images/](./docs/images/) include icons from
[Lucide](https://github.com/lucide-icons/lucide). Some of those icons are
derived from [Feather](https://github.com/feathericons/feather). The following
notices reproduce the license information supplied with `lucide-react`.

```text
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

The Feather-derived Lucide icons are also covered by:

```text
The MIT License (MIT)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Trademarks

Node-RED is a trademark of the OpenJS Foundation. Architecture Viewer is an
independent project and is not endorsed by or affiliated with Node-RED or the
OpenJS Foundation. See the [OpenJS Foundation trademark policy](https://trademark-policy.openjsf.org/).

This notice is provided for practical guidance only and is not legal advice.
