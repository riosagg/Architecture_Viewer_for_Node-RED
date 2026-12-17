import ts from "typescript";

const legacy = new Set(["componentWillMount", "componentWillReceiveProps", "componentWillUpdate"]);
const deprecated = new Set([
  "react.renderComponent", "react.renderComponentToString", "react.renderComponentToStaticMarkup",
  "react.isValidComponent", "react.PropTypes.component", "react.PropTypes.renderable", "react.isValidClass",
  "react.addons.classSet", "react.addons.cloneWithProps", "react.render", "react.unmountComponentAtNode",
  "react.findDOMNode", "react.renderToString", "react.renderToStaticMarkup", "react.addons.LinkedStateMixin",
  "react.createClass", "react.addons.TestUtils", "react.PropTypes", "react.DOM",
  "react-addons-perf.printDOM", "react-addons-perf.getMeasurementsSummaryMap",
  "react-dom.render", "react-dom.hydrate", "react-dom.unmountComponentAtNode",
  "react-dom/server.renderToNodeStream",
]);
const modules = new Set(["react", "react-dom", "react-dom/server", "react-addons-perf", "create-react-class"]);
const globals = { React: "react", ReactDOM: "react-dom", ReactDOMServer: "react-dom/server", ReactPerf: "react-addons-perf", Perf: "react-addons-perf" };

function unwrap(node) {
  while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isTypeAssertionExpression(node) || ts.isNonNullExpression(node) || ts.isSatisfiesExpression(node))) node = node.expression;
  return node;
}

function member(node) {
  node = unwrap(node);
  if (ts.isPropertyAccessExpression(node)) return { object: node.expression, name: node.name.text };
  if (ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression)) return { object: node.expression, name: node.argumentExpression.text };
  return null;
}

function nameOf(node) {
  if (node && ts.isComputedPropertyName(node)) node = node.expression;
  return node && (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) ? node.text : null;
}

export function analyzeSource(text, filename = "input.tsx") {
  const kind = filename.endsWith(".json") || /(?:^|\/)\.babelrc$/.test(filename) ? ts.ScriptKind.JSON : filename.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const file = ts.createSourceFile(filename, text, ts.ScriptTarget.Latest, true, kind);
  const host = {
    getSourceFile: name => name === filename ? file : undefined, getDefaultLibFileName: () => "",
    writeFile() {}, getCurrentDirectory: () => "", getDirectories: () => [], fileExists: name => name === filename,
    readFile: name => name === filename ? text : undefined, getCanonicalFileName: name => name,
    useCaseSensitiveFileNames: () => true, getNewLine: () => "\n",
  };
  const checker = ts.createProgram([filename], { noLib: true, noResolve: true, allowJs: true, target: ts.ScriptTarget.Latest, jsx: ts.JsxEmit.ReactJSX }, host).getTypeChecker();
  const diagnostics = [];
  const seen = new Set();
  const symbol = node => checker.getSymbolAtLocation(node);
  const imported = new Map();
  const nodes = [];
  function collect(node) { nodes.push(node); ts.forEachChild(node, collect); }
  collect(file);

  function report(node, ruleId, severity, message) {
    const start = node.getStart(file);
    const key = `${start}:${ruleId}`;
    if (seen.has(key)) return;
    seen.add(key);
    const position = file.getLineAndCharacterOfPosition(start);
    diagnostics.push({ file: filename, ruleId, severity, line: position.line + 1, column: position.character + 1, message });
  }

  for (const diagnostic of file.parseDiagnostics) report(file, "lint/parse-error", 2, ts.flattenDiagnosticMessageText(diagnostic.messageText, " "));

  for (const node of nodes) {
    if (!ts.isImportDeclaration(node) || !ts.isStringLiteral(node.moduleSpecifier) || !modules.has(node.moduleSpecifier.text)) continue;
    const base = node.moduleSpecifier.text;
    const clause = node.importClause;
    if (clause?.name) imported.set(symbol(clause.name), base);
    if (clause?.namedBindings && ts.isNamespaceImport(clause.namedBindings)) imported.set(symbol(clause.namedBindings.name), base);
    if (clause?.namedBindings && ts.isNamedImports(clause.namedBindings)) {
      for (const item of clause.namedBindings.elements) {
        const canonical = `${base}.${(item.propertyName ?? item.name).text}`;
        imported.set(symbol(item.name), canonical);
        if (deprecated.has(canonical)) report(item, "react/no-deprecated", 2, "Use the supported React API instead of this deprecated export.");
      }
    }
  }

  function canonical(node, visited = new Set()) {
    node = unwrap(node);
    if (!node || visited.size > 32) return null;
    const access = member(node);
    if (access) { const base = canonical(access.object, visited); return base ? `${base}.${access.name}` : null; }
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "require" && !symbol(node.expression)
      && node.arguments.length === 1 && ts.isStringLiteral(node.arguments[0]) && modules.has(node.arguments[0].text)) return node.arguments[0].text;
    if (!ts.isIdentifier(node)) return null;
    const binding = symbol(node);
    if (!binding) return globals[node.text] ?? null;
    if (imported.has(binding)) return imported.get(binding);
    if (visited.has(binding)) return null;
    visited.add(binding);
    for (const declaration of binding.declarations ?? []) {
      if (ts.isVariableDeclaration(declaration) && declaration.initializer) return canonical(declaration.initializer, visited);
      if (ts.isBindingElement(declaration) && ts.isObjectBindingPattern(declaration.parent)) {
        const variable = declaration.parent.parent;
        const base = ts.isVariableDeclaration(variable) && variable.initializer ? canonical(variable.initializer, visited) : null;
        const field = nameOf(declaration.propertyName ?? declaration.name);
        return base && field ? `${base}.${field}` : null;
      }
    }
    return null;
  }

  function component(node, visited = new Set()) {
    if (!node || visited.has(node)) return false;
    visited.add(node);
    if (ts.isObjectLiteralExpression(node)) return ts.isCallExpression(node.parent)
      && ["react.createClass", "create-react-class"].includes(canonical(node.parent.expression));
    if (!ts.isClassDeclaration(node) && !ts.isClassExpression(node)) return false;
    return node.heritageClauses?.some(clause => clause.token === ts.SyntaxKind.ExtendsKeyword && clause.types.some(type => {
      if (["react.Component", "react.PureComponent"].includes(canonical(type.expression))) return true;
      return symbol(type.expression)?.declarations?.some(declaration => component(declaration, visited));
    })) ?? false;
  }

  const assignments = nodes.filter(node => ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(node.left));
  function initializer(node) {
    const binding = symbol(node);
    let value = binding?.declarations?.find(ts.isVariableDeclaration)?.initializer;
    for (const write of assignments) if (write.getStart(file) < node.getStart(file) && symbol(write.left) === binding) value = write.right;
    return value;
  }
  function constant(node, visited = new Set()) {
    node = unwrap(node);
    if (!node || visited.size > 32) return null;
    if (ts.isStringLiteralLike(node)) return node.text;
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      const left = constant(node.left, new Set(visited)), right = constant(node.right, new Set(visited));
      return left !== null && right !== null ? left + right : null;
    }
    if (ts.isTemplateExpression(node)) {
      let value = node.head.text;
      for (const span of node.templateSpans) {
        const part = constant(span.expression, new Set(visited));
        if (part === null) return null;
        value += part + span.literal.text;
      }
      return value;
    }
    if (!ts.isIdentifier(node)) return null;
    const binding = symbol(node);
    if (!binding || visited.has(binding)) return null;
    visited.add(binding);
    return constant(initializer(node), visited);
  }
  function prefix(node, visited = new Set()) {
    node = unwrap(node);
    if (!node || visited.size > 32) return null;
    const fixed = constant(node);
    if (fixed !== null) return fixed;
    if (ts.isTemplateExpression(node)) return node.head.text;
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) return prefix(node.left, visited);
    if (!ts.isIdentifier(node)) return null;
    const binding = symbol(node);
    if (!binding || visited.has(binding)) return null;
    visited.add(binding);
    const expression = initializer(node);
    return expression ? prefix(expression, visited) : null;
  }
  function globalLocation(node) {
    node = unwrap(node);
    const unbound = identifier => !symbol(identifier)?.declarations?.length;
    if (ts.isIdentifier(node)) return node.text === "location" && unbound(node);
    const access = member(node);
    return access?.name === "location" && ts.isIdentifier(access.object)
      && ["window", "globalThis", "document", "self"].includes(access.object.text) && unbound(access.object);
  }

  const configuration = /(?:^|\/)(?:next\.config\.[cm]?[jt]s|babel\.config\.[cm]?[jt]s|\.babelrc(?:\.[cm]?[jt]s|\.json)?|\.oxlintrc\.json|oxlint\.config\.[cm]?[jt]s|package\.json)$/.test(filename.replaceAll("\\", "/"));
  for (const node of nodes) {
    if ((ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) && deprecated.has(canonical(node))) {
      report(node, "react/no-deprecated", 2, "Use the supported React API instead of this deprecated member.");
    }
    if (ts.isBindingElement(node) && deprecated.has(canonical(node.name))) report(node, "react/no-deprecated", 2, "Use the supported React API instead of this deprecated binding.");
    if ((ts.isClassDeclaration(node) || ts.isClassExpression(node) || ts.isObjectLiteralExpression(node)) && component(node)) {
      for (const item of node.members ?? node.properties ?? []) if (legacy.has(nameOf(item.name))) report(item, "react/no-deprecated", 2, "Replace the deprecated React lifecycle method.");
    }
    if (ts.isPropertyAccessExpression(node) && node.expression.kind === ts.SyntaxKind.ThisKeyword && node.name.text === "transferPropsTo") {
      let parent = node.parent;
      while (parent && !component(parent)) parent = parent.parent;
      if (parent) report(node, "react/no-deprecated", 2, "Replace the deprecated React instance method.");
    }
    let target, destination;
    if (ts.isCallExpression(node) && member(node.expression)?.name === "assign" && node.arguments[0] && !ts.isSpreadElement(node.arguments[0])) {
      target = member(node.expression).object; destination = node.arguments[0];
    } else if (ts.isBinaryExpression(node) && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && node.operatorToken.kind <= ts.SyntaxKind.LastAssignment && member(node.left)?.name === "href") {
      target = member(node.left).object; destination = node.right;
    }
    if (target && globalLocation(target)) {
      const value = prefix(destination);
      if (value !== null && !/^(?:[a-z][\d+.a-z-]*:|\/\/)/i.test(value)) report(node, "@next/next/no-location-assign-relative-destination", 1, "Use Next.js navigation for internal destinations.");
    }
    if (configuration && (ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node))) {
      const name = nameOf(node.name);
      if (["reactCompiler", "compilerOptions"].includes(name) && node.initializer?.kind !== ts.SyntaxKind.FalseKeyword) report(node, "react-hooks/config", 2, "Custom React Compiler configuration requires a lint compatibility review.");
      if (name === "gating") report(node, "react-hooks/gating", 2, "React Compiler gating is not supported by the fixed lint profile.");
    }
    if (configuration && ts.isStringLiteralLike(node) && /(?:^|\/)babel-plugin-react-compiler$/.test(node.text)) report(node, "react-hooks/config", 2, "A custom React Compiler plugin requires a lint compatibility review.");
  }
  return diagnostics;
}
