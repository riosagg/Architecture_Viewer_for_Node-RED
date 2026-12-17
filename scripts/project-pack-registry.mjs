import ts from "typescript";

export function planRegistryUpdate(source, projectId, exportName) {
  const context = inspect(source);
  const unchanged = (reason) => ({ updated: false, reason });
  if (!context) return unchanged("registry.ts needs manual registration (expected a simple Record<string, ProjectPack> registry).");
  const { file, anchor, object } = context;
  const entries = object.properties.filter(property => property.name.text === projectId);
  if (entries.length > 1) return unchanged("The pack id has duplicate registry entries.");

  const moduleName = "./" + projectId;
  const bindings = runtimeBindings(file, moduleName, exportName);
  const existing = entries[0];
  if (existing) {
    return bindings.includes(existing.initializer.text)
      ? { updated: true, source }
      : unchanged("The existing registry entry needs a matching runtime import; review it manually.");
  }

  const localName = bindings[0] ?? exportName;
  const needsImport = bindings.length === 0;
  if (needsImport && topLevelBindings(file).has(localName)) {
    return unchanged("The generated import name is already bound; register the pack with a unique alias.");
  }
  const eol = source.includes("\r\n") ? "\r\n" : "\n";
  const position = object.getStart(file) + 1;
  const trailingLine = /^[\r\n]/.test(source.slice(position)) ? "" : eol;
  const edits = [{
    position,
    text: eol + "  " + JSON.stringify(projectId) + ": " + localName + "," + trailingLine,
  }];
  if (needsImport) edits.push({
    position: anchor.end,
    text: eol + "import { " + exportName + " } from " + JSON.stringify(moduleName) + ";",
  });
  let updated = source;
  for (const edit of edits.sort((a, b) => b.position - a.position)) {
    updated = updated.slice(0, edit.position) + edit.text + updated.slice(edit.position);
  }
  const candidate = inspect(updated);
  const entry = candidate?.object.properties.find(property => property.name.text === projectId);
  if (!entry || entry.initializer.text !== localName
    || !runtimeBindings(candidate.file, moduleName, exportName).includes(localName)) {
    return unchanged("The candidate registry could not be validated; register the pack manually.");
  }
  return { updated: true, source: updated };
}

function inspect(source) {
  const file = ts.createSourceFile("registry.ts", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  if (file.parseDiagnostics.length) return null;
  const anchor = file.statements.find(statement =>
    ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)
    && statement.moduleSpecifier.text === "./types"
    && statement.importClause?.namedBindings && ts.isNamedImports(statement.importClause.namedBindings)
    && statement.importClause.namedBindings.elements.some(element => element.name.text === "ProjectPack"
      && (element.propertyName?.text ?? element.name.text) === "ProjectPack"));
  const declaration = file.statements
    .filter(statement => ts.isVariableStatement(statement)
      && statement.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword))
    .flatMap(statement => statement.declarationList.declarations)
    .find(node => ts.isIdentifier(node.name) && node.name.text === "projectPackRegistry");
  const object = declaration?.initializer;
  if (!anchor || !object || !ts.isObjectLiteralExpression(object)
    || !isOpenRegistryType(declaration.type, file)) return null;
  if (!object.properties.every(property => ts.isPropertyAssignment(property)
    && (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))
    && ts.isIdentifier(property.initializer))) return null;
  return { file, anchor, object };
}

function isOpenRegistryType(type, file) {
  if (!type || !ts.isTypeReferenceNode(type) || !ts.isIdentifier(type.typeName)
    || type.typeName.text !== "Record" || type.typeArguments?.length !== 2
    || topLevelBindings(file).has("Record")) return false;
  const [key, value] = type.typeArguments;
  return key.kind === ts.SyntaxKind.StringKeyword && ts.isTypeReferenceNode(value)
    && ts.isIdentifier(value.typeName) && value.typeName.text === "ProjectPack"
    && !value.typeArguments?.length;
}

function runtimeBindings(file, moduleName, exportName) {
  return file.statements.flatMap(statement => {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)
      || statement.moduleSpecifier.text !== moduleName || statement.importClause?.isTypeOnly) return [];
    const imports = statement.importClause?.namedBindings;
    if (!imports || !ts.isNamedImports(imports)) return [];
    return imports.elements.filter(element => !element.isTypeOnly
      && (element.propertyName?.text ?? element.name.text) === exportName)
      .map(element => element.name.text);
  });
}

function topLevelBindings(file) {
  const names = new Set();
  function add(name) {
    if (!name) return;
    if (ts.isIdentifier(name)) names.add(name.text);
    else if (ts.isObjectBindingPattern(name) || ts.isArrayBindingPattern(name)) {
      name.elements.forEach(element => { if (ts.isBindingElement(element)) add(element.name); });
    }
  }
  for (const statement of file.statements) {
    if (ts.isImportDeclaration(statement)) {
      add(statement.importClause?.name);
      const imports = statement.importClause?.namedBindings;
      if (imports && ts.isNamedImports(imports)) imports.elements.forEach(element => add(element.name));
      else if (imports && ts.isNamespaceImport(imports)) add(imports.name);
    } else if (ts.isVariableStatement(statement)) {
      statement.declarationList.declarations.forEach(declaration => add(declaration.name));
    } else if (statement.name) add(statement.name);
  }
  return names;
}
