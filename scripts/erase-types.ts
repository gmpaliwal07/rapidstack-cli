import ts from 'typescript'

/** Turns a TypeScript template into JavaScript by cutting out the types. Everything else, including template markers, stays as written. */
export function eraseTypes(source: string, file: string): string {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  const cuts: [start: number, end: number][] = []
  const cut = (start: number, end: number): void => void cuts.push([start, end])
  /** Removes a whole statement together with its line break. */
  const cutStatement = (node: ts.Node) => cut(node.getStart(), source[node.end] === '\n' ? node.end + 1 : node.end)
  const cutAnnotation = (type: ts.TypeNode | undefined) => {
    if (type) cut(source.lastIndexOf(':', type.getStart()), type.end)
  }

  const visit = (node: ts.Node): void => {
    if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) return cutStatement(node)
    if (ts.canHaveModifiers(node) && ts.getModifiers(node)?.some(m => m.kind === ts.SyntaxKind.DeclareKeyword)) return cutStatement(node)
    if (ts.isImportDeclaration(node) && node.importClause?.isTypeOnly) return cutStatement(node)
    if (ts.isExportDeclaration(node) && node.isTypeOnly) return cutStatement(node)
    if (ts.isNamedImports(node)) {
      const values = node.elements.filter(e => !e.isTypeOnly)
      if (values.length < node.elements.length) {
        const clause = node.parent as ts.ImportClause
        if (values.length) {
          cut(node.getStart(), node.end)
          inserts.set(node.getStart(), `{ ${values.map(e => e.getText()).join(', ')} }`)
        } else if (clause.name) cut(clause.name.end, node.end)
        else cutStatement(clause.parent)
      }
      return
    }
    if (ts.isVariableDeclaration(node) || ts.isParameter(node) || ts.isFunctionLike(node)) {
      cutAnnotation(node.type)
      if ('questionToken' in node && node.questionToken) cut(node.questionToken.getStart(), node.questionToken.end)
    }
    if (ts.isFunctionLike(node) && node.typeParameters) cut(node.typeParameters.pos - 1, node.typeParameters.end + 1)
    if (ts.isCallExpression(node) && node.typeArguments) cut(node.typeArguments.pos - 1, node.typeArguments.end + 1)
    if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) cut(node.expression.end, node.end)
    if (ts.isNonNullExpression(node)) cut(node.expression.end, node.end)
    if (ts.isTypeNode(node)) return
    ts.forEachChild(node, visit)
  }
  const inserts = new Map<number, string>()
  visit(tree)

  let out = ''
  let at = 0
  for (const [start, end] of cuts.sort((a, b) => a[0] - b[0])) {
    if (start < at) continue
    out += source.slice(at, start) + (inserts.get(start) ?? '')
    at = end
  }
  out += source.slice(at)
  const problems = (ts.transpileModule(out, { fileName: file.replace(/\.ts$/, '.js'), reportDiagnostics: true, compilerOptions: { allowJs: true, target: ts.ScriptTarget.ES2023 } }).diagnostics ?? []).filter(d => d.category === ts.DiagnosticCategory.Error)
  if (problems.length) throw new Error(`${file}: ${ts.flattenDiagnosticMessageText(problems[0].messageText, ' ')}`)
  return out.replace(/\n{3,}/g, '\n\n')
}
