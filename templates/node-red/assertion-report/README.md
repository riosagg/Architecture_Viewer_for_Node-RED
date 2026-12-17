# Assertion Report Starter

This synthetic-data flow uses the standard Inject, Function, and Debug nodes.
No extra palette packages are required.

1. Import `minimal-assertion-flow.json` in a trusted local Node-RED editor and deploy.
2. Click **Synthetic PASS** or **Expected FAIL**.
3. Copy the JSON string from `msg.payload` in the Debug sidebar.
4. Save it as a separate `.json` file in the wrapper server's export directory.
5. Set `NODE_RED_EXPORT_DIR` for the wrapper and restart it.

The flow has no HTTP endpoints and does not write files. For automated saving,
connect a File node after **Export JSON**, set a destination on the Node-RED
server, and write one file per run. The directory must be accessible to the
wrapper server. Do not send its local path to the browser or expose the Node-RED
editor/admin API publicly.

The three `.function.js` files contain Function-node bodies, not standalone
modules. Paste them into the matching nodes when customizing the flow; the
bundled flow uses the same bodies.

Only **Client Runtime** is asserted. Other default-template nodes stay UNKNOWN.
Add assertions or [generate a matching pack](../../../docs/PROJECT_PACK_GENERATOR.md).
The dashboard's bundled samples cover all nine direct template assertion stages.

`FAIL_EXPECTED` marks an intentionally failing negative test; ordinary FAIL
alone does not. Use `scenario` to keep the mapping when the flow name is generic.
See the [Export Schema](../../../docs/NODE_RED_EXPORT_SCHEMA.md).
