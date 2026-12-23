import { monaco } from '../monaco/api.ts'
import { codeActions, forOwnFiles, formatting, rename } from './changing.ts'
import { completion } from './completion.ts'
import { definition, folding, highlights, hover, inlayHints, references, semanticTokens, signatureHelp, symbols, typeDefinition } from './reading.ts'

const { languages } = monaco
/** Monaco keeps providers for the whole page, so this runs once, when the editor is first loaded. */
languages.registerCompletionItemProvider(forOwnFiles, completion)
languages.registerHoverProvider(forOwnFiles, hover)
languages.registerSignatureHelpProvider(forOwnFiles, signatureHelp)
languages.registerDefinitionProvider(forOwnFiles, definition)
languages.registerTypeDefinitionProvider(forOwnFiles, typeDefinition)
languages.registerReferenceProvider(forOwnFiles, references)
languages.registerDocumentHighlightProvider(forOwnFiles, highlights)
languages.registerFoldingRangeProvider(forOwnFiles, folding)
languages.registerDocumentSymbolProvider(forOwnFiles, symbols)
languages.registerDocumentSemanticTokensProvider(forOwnFiles, semanticTokens)
languages.registerInlayHintsProvider(forOwnFiles, inlayHints)
languages.registerRenameProvider(forOwnFiles, rename)
languages.registerCodeActionProvider(forOwnFiles, codeActions, { providedCodeActionKinds: ['quickfix', 'source.organizeImports'] })
languages.registerDocumentFormattingEditProvider(forOwnFiles, formatting)
