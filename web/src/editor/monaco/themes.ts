import { monaco } from './api.ts'
import { PALETTES, type Palette, type ThemeName } from './palettes.ts'

const themeId = (name: ThemeName) => `diner-${name}`
export const applyTheme = (name: ThemeName) => monaco.editor.setTheme(themeId(name))

function themeOf(p: Palette, name: ThemeName): monaco.editor.IStandaloneThemeData {
  const bare = (hex: string) => hex.slice(1)
  const rule = (token: string, colour: string, fontStyle?: string) => ({ token, foreground: bare(colour), ...(fontStyle === undefined ? {} : { fontStyle }) })
  const strong = name === 'contrast'
  const [one, two, three] = p.brackets
  return {
    base: strong ? 'hc-black' : p.dark ? 'vs-dark' : 'vs',
    inherit: true,
    rules: [
      { token: '', foreground: bare(p.text), background: bare(p.paper) },
      // Monaco's quick colouring, before TypeScript has looked at the file.
      rule('comment', p.comment, 'italic'), rule('keyword', p.keyword), rule('string', p.string), rule('string.escape', p.number), rule('number', p.number), rule('regexp', p.regexp),
      rule('type.identifier', p.type), rule('identifier', p.text), rule('delimiter', p.punctuation), rule('operator', p.punctuation), rule('annotation', p.type),
      // What TypeScript knows about each name.
      rule('variable', p.text), rule('parameter', p.parameter), rule('property', p.property), rule('function', p.function), rule('method', p.function),
      rule('class', p.type), rule('interface', p.type), rule('type', p.type), rule('typeParameter', p.type), rule('enum', p.type), rule('enumMember', p.number), rule('namespace', p.type),
      rule('variable.deprecated', p.soft, 'strikethrough'), rule('function.deprecated', p.soft, 'strikethrough'), rule('method.deprecated', p.soft, 'strikethrough'), rule('property.deprecated', p.soft, 'strikethrough'),
    ],
    colors: {
      foreground: p.text, descriptionForeground: p.soft, errorForeground: p.bad, focusBorder: p.link, 'icon.foreground': p.soft,
      'editor.background': p.paper, 'editor.foreground': p.text, 'editorCursor.foreground': p.main, 'editorLineNumber.foreground': strong ? p.soft : p.comment, 'editorLineNumber.activeForeground': p.main,
      'editor.lineHighlightBackground': p.currentLine, 'editor.lineHighlightBorder': strong ? p.line : '#00000000',
      'editor.selectionBackground': p.selection, 'editor.inactiveSelectionBackground': `${p.selection}99`, 'editor.selectionHighlightBackground': `${p.selection}77`, 'editor.selectionHighlightBorder': '#00000000',
      ...(strong ? { 'editor.selectionForeground': '#ffffff' } : {}),
      'editor.wordHighlightBackground': `${p.selection}88`, 'editor.wordHighlightStrongBackground': `${p.selection}bb`, 'editor.wordHighlightTextBackground': `${p.selection}66`,
      'editor.findMatchBackground': p.match, 'editor.findMatchBorder': p.main, 'editor.findMatchHighlightBackground': `${p.match}aa`,
      'editorBracketHighlight.foreground1': one, 'editorBracketHighlight.foreground2': two, 'editorBracketHighlight.foreground3': three,
      'editorBracketHighlight.foreground4': one, 'editorBracketHighlight.foreground5': two, 'editorBracketHighlight.foreground6': three, 'editorBracketHighlight.unexpectedBracket.foreground': p.bad,
      'editorBracketMatch.background': `${p.selection}66`, 'editorBracketMatch.border': p.main,
      'editorBracketPairGuide.activeBackground1': `${one}88`, 'editorBracketPairGuide.activeBackground2': `${two}88`, 'editorBracketPairGuide.activeBackground3': `${three}88`,
      'editorIndentGuide.background1': `${p.line}80`, 'editorIndentGuide.activeBackground1': p.line,
      'editorError.foreground': p.bad, 'editorWarning.foreground': p.warn, 'editorInfo.foreground': p.link, 'editorHint.foreground': p.soft, 'editorUnnecessaryCode.opacity': strong ? '#000000dd' : '#000000b8',
      'editorGutter.background': p.paper, 'editorLink.activeForeground': p.link, 'editorInlayHint.foreground': p.soft, 'editorInlayHint.background': `${p.raise}aa`, 'editorLightBulb.foreground': p.main, 'editorLightBulbAutoFix.foreground': p.main,
      'editorStickyScroll.background': p.panel, 'editorStickyScrollHover.background': p.raise, 'editorStickyScroll.border': p.line, 'editorStickyScroll.shadow': '#00000000',
      'editorWidget.background': p.panel, 'editorWidget.foreground': p.text, 'editorWidget.border': p.line, 'widget.shadow': p.dark ? '#00000088' : '#5a3a1a33', 'widget.border': p.line,
      'editorHoverWidget.background': p.panel, 'editorHoverWidget.foreground': p.text, 'editorHoverWidget.border': p.line, 'editorHoverWidget.statusBarBackground': p.raise,
      'editorSuggestWidget.background': p.panel, 'editorSuggestWidget.border': p.line, 'editorSuggestWidget.foreground': p.text, 'editorSuggestWidget.highlightForeground': p.main, 'editorSuggestWidget.focusHighlightForeground': p.main,
      'editorSuggestWidget.selectedBackground': p.raise, 'editorSuggestWidget.selectedForeground': p.text, 'editorSuggestWidget.selectedIconForeground': p.text, 'editorSuggestWidgetStatus.foreground': p.soft,
      'editorMarkerNavigation.background': p.panel, 'editorMarkerNavigationError.background': p.bad, 'editorMarkerNavigationError.headerBackground': p.raise, 'editorMarkerNavigationWarning.background': p.warn,
      'symbolIcon.functionForeground': p.function, 'symbolIcon.methodForeground': p.function, 'symbolIcon.constructorForeground': p.function, 'symbolIcon.variableForeground': p.link, 'symbolIcon.fieldForeground': p.property, 'symbolIcon.propertyForeground': p.property,
      'symbolIcon.classForeground': p.type, 'symbolIcon.interfaceForeground': p.type, 'symbolIcon.enumeratorForeground': p.type, 'symbolIcon.moduleForeground': p.soft, 'symbolIcon.keywordForeground': p.keyword, 'symbolIcon.snippetForeground': p.main, 'symbolIcon.constantForeground': p.number, 'symbolIcon.textForeground': p.soft,
      'peekView.border': p.main, 'peekViewEditor.background': p.ground, 'peekViewEditorGutter.background': p.ground, 'peekViewResult.background': p.panel, 'peekViewTitle.background': p.raise, 'peekViewTitleLabel.foreground': p.text, 'peekViewTitleDescription.foreground': p.soft,
      'peekViewResult.fileForeground': p.text, 'peekViewResult.lineForeground': p.soft, 'peekViewResult.selectionBackground': p.raise, 'peekViewResult.selectionForeground': p.text, 'peekViewEditor.matchHighlightBackground': p.match, 'peekViewResult.matchHighlightBackground': p.match,
      'list.hoverBackground': `${p.raise}99`, 'list.hoverForeground': p.text, 'list.focusBackground': p.raise, 'list.focusForeground': p.text, 'list.activeSelectionBackground': p.raise, 'list.activeSelectionForeground': p.text, 'list.highlightForeground': p.main, 'list.focusHighlightForeground': p.main, 'list.focusOutline': p.link,
      'quickInput.background': p.panel, 'quickInput.foreground': p.text, 'quickInputList.focusBackground': p.raise, 'quickInputList.focusForeground': p.text, 'pickerGroup.border': p.line, 'pickerGroup.foreground': p.soft,
      'input.background': p.ground, 'input.foreground': p.text, 'input.border': p.line, 'input.placeholderForeground': p.soft, 'inputOption.activeBackground': p.raise, 'inputOption.activeBorder': p.main, 'inputOption.activeForeground': p.text,
      'inputValidation.infoBackground': p.panel, 'inputValidation.infoBorder': p.link, 'inputValidation.infoForeground': p.text, 'inputValidation.warningBackground': p.panel, 'inputValidation.warningBorder': p.warn,
      'inputValidation.errorBackground': p.panel, 'inputValidation.errorBorder': p.bad, 'button.background': p.main, 'button.foreground': p.dark ? '#33200a' : '#fffaf0', 'button.hoverBackground': p.main,
      'menu.background': p.panel, 'menu.foreground': p.text, 'menu.selectionBackground': p.raise, 'menu.selectionForeground': p.text, 'menu.separatorBackground': p.line, 'menu.border': p.line, 'keybindingLabel.foreground': p.text, 'keybindingLabel.background': p.raise, 'keybindingLabel.border': p.line, 'keybindingLabel.bottomBorder': p.line,
      'textLink.foreground': p.link, 'textLink.activeForeground': p.link, 'textCodeBlock.background': p.ground, 'textPreformat.foreground': p.text,
      'diffEditor.insertedTextBackground': `${p.good}33`, 'diffEditor.removedTextBackground': `${p.bad}33`, 'diffEditor.insertedLineBackground': `${p.good}1c`, 'diffEditor.removedLineBackground': `${p.bad}1c`, 'diffEditor.border': p.line, 'diffEditor.diagonalFill': `${p.line}66`,
      ...(strong ? { 'diffEditor.insertedTextBorder': p.good, 'diffEditor.removedTextBorder': p.bad } : {}),
      'scrollbar.shadow': '#00000000', 'scrollbarSlider.background': `${p.line}88`, 'scrollbarSlider.hoverBackground': `${p.line}cc`, 'scrollbarSlider.activeBackground': p.line, 'editorOverviewRuler.border': '#00000000', 'editorRuler.foreground': p.line,
      ...(strong ? { contrastBorder: p.line, contrastActiveBorder: p.main } : {}),
    },
  }
}
for (const name of Object.keys(PALETTES) as ThemeName[]) monaco.editor.defineTheme(themeId(name), themeOf(PALETTES[name], name))
