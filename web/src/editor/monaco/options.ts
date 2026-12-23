import { IStorageService } from 'monaco-editor/platform/storage/common/storage.js'
import { StandaloneServices } from 'monaco-editor/editor/standalone/browser/standaloneServices.js'
import type { monaco } from './api.ts'

// Opens the explanation beside the suggestions from the start. Monaco has no setting for it.
StandaloneServices.get(IStorageService).store('expandSuggestionDocs', true, 0, 0)

export const FONT = "'JetBrains Mono Variable', ui-monospace, Menlo, Consolas, monospace"

export const optionsFor = (): monaco.editor.IEditorOptions & monaco.editor.IGlobalEditorOptions => ({
  fontFamily: FONT, fontSize: 15, lineHeight: 25, fontLigatures: false, fontWeight: '450',
  automaticLayout: true,
  // Popups may stick out of the editor. They stay inside its element, because Monaco's shortcuts only work there.
  fixedOverflowWidgets: true,
  minimap: { enabled: false }, stickyScroll: { enabled: true, maxLineCount: 3 },
  padding: { top: 14, bottom: 14 }, scrollBeyondLastLine: false, lineNumbersMinChars: 3, lineDecorationsWidth: 14, glyphMargin: false, folding: true, showFoldingControls: 'mouseover',
  bracketPairColorization: { enabled: true, independentColorPoolPerBracketType: false }, guides: { bracketPairs: 'active', bracketPairsHorizontal: false, indentation: true },
  renderLineHighlight: 'all', roundedSelection: true, cursorBlinking: 'smooth', cursorWidth: 2,
  scrollbar: { verticalScrollbarSize: 12, horizontalScrollbarSize: 12, useShadows: false }, overviewRulerBorder: false, overviewRulerLanes: 2,
  'semanticHighlighting.enabled': true, inlayHints: { enabled: 'off' }, codeLens: false,
  quickSuggestions: { other: true, comments: false, strings: true }, wordBasedSuggestions: 'off', suggestSelection: 'first', snippetSuggestions: 'inline',
  suggest: { showStatusBar: true, insertMode: 'replace', localityBonus: false, preview: false },
  hover: { delay: 300, above: true, sticky: true }, parameterHints: { enabled: true, cycle: true },
  gotoLocation: { multipleDefinitions: 'goto', multipleTypeDefinitions: 'goto' },
  linkedEditing: false, formatOnPaste: false, formatOnType: false,
  unicodeHighlight: { ambiguousCharacters: false }, readOnlyMessage: { value: 'This file is only here to read. Your own files are in the other tabs.' },
})
