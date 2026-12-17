# Architecture Viewer Agent Instructions

This template does not bundle or require local agent skills.

Implementation stack:
- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui
- Lucide Icons
- React Flow / @xyflow/react

Project goal:
Build a technical dashboard for generic Node-RED assertion-report exports.

Node-RED remains the backend validation engine.
The Next.js app reads export JSON from `NODE_RED_EXPORT_DIR` or `NODE_RED_SAMPLE_EXPORT_DIR`.

Do not expose Node-RED admin UI or admin API to the browser.
Keep local file reading inside server-side Route Handlers only.

## UI Copy

- Let layout and visual hierarchy explain the interface before adding supporting text.
- Avoid redundant descriptions and secondary labels.
- Keep text needed for actions, states, errors, and accessibility.

## Verification

Use the build and verification commands in the README. Review security and
privacy boundaries when changing data loading, exports, or deployment.
