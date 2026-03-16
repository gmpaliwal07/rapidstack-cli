const vscode = require('vscode')

function activate(context) {
  const collection = vscode.languages.createDiagnosticCollection('rapid')

  const validateDocument = doc => {
    if (!doc.fileName.endsWith('.rapid')) return

    const text = doc.getText()
    const lines = text.split('\n')
    const diagnostics = []

    // Find first non-empty line
    const firstLineText = lines.find(l => l.trim() !== '')
    const firstLineIndex = lines.findIndex(l => l.trim() !== '')

    const stripTypesCount = (text.match(/@stripTypes/g) || []).length
    const endStripTypesCount = (text.match(/@endStripTypes/g) || []).length

    if (stripTypesCount !== endStripTypesCount) {
      diagnostics.push(
        new vscode.Diagnostic(
          new vscode.Range(0, 0, doc.lineCount - 1, 0),
          `Unmatched @stripTypes/@endStripTypes: ${stripTypesCount} vs ${endStripTypesCount}`,
          vscode.DiagnosticSeverity.Warning
        )
      )
    }
    if (firstLineText) {
      if (!firstLineText.trim().match(/^@language\s+(json|typescript|yaml)$/i)) {
        const range = new vscode.Range(firstLineIndex, 0, firstLineIndex, firstLineText.length)
        diagnostics.push(
          new vscode.Diagnostic(
            range,
            'First line must be: @language typescript, json, or yaml',
            vscode.DiagnosticSeverity.Error
          )
        )
      }
    }

    // @if / @endif check
    const ifCount = (text.match(/@if\s+/g) || []).length
    const endifCount = (text.match(/@endif/g) || []).length
    if (ifCount !== endifCount) {
      diagnostics.push(
        new vscode.Diagnostic(
          new vscode.Range(0, 0, doc.lineCount - 1, 0),
          `Unmatched @if/@endif blocks: ${ifCount} @if vs ${endifCount} @endif`,
          vscode.DiagnosticSeverity.Error
        )
      )
    }

    // @{ } check
    const openBraces = (text.match(/@\{/g) || []).length
    const closeBraces = (text.match(/\}/g) || []).length
    if (openBraces > closeBraces) {
      diagnostics.push(
        new vscode.Diagnostic(
          new vscode.Range(0, 0, doc.lineCount - 1, 0),
          `Unclosed @{variable}: ${openBraces} opening vs ${closeBraces} closing`,
          vscode.DiagnosticSeverity.Error
        )
      )
    }

    collection.set(doc.uri, diagnostics)
  }

  // These three lines only
  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument(validateDocument),
    vscode.workspace.onDidChangeTextDocument(e => validateDocument(e.document)),
    vscode.workspace.onDidCloseTextDocument(doc => collection.delete(doc.uri))
  )
}

exports.activate = activate
