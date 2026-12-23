/** The game's own shortcuts, on top of Monaco's, which are the same as in VS Code. */
import { monaco } from './api.ts'

export type Commands = {
  save(): void
  openDay(): void
  test(): void
  goBack(): void
  help(): void
  /** The cursor left the editor. */
  leave(): void
}
const { KeyCode, KeyMod } = monaco
const isMac = /Mac|iP(hone|ad)/.test(navigator.platform)

export function addActions(editor: monaco.editor.ICodeEditor & Partial<Pick<monaco.editor.IStandaloneCodeEditor, 'addAction'>>, commands: Commands): () => void {
  if (!editor.addAction) return () => {}
  let hasHints = false
  const actions: monaco.editor.IActionDescriptor[] = [
    { id: 'diner.save', label: 'Save and format', keybindings: [KeyMod.CtrlCmd | KeyCode.KeyS], run: commands.save },
    { id: 'diner.open', label: 'Open the diner', keybindings: [KeyMod.CtrlCmd | KeyCode.Enter], run: commands.openDay },
    { id: 'diner.test', label: 'Test in the kitchen', keybindings: [KeyMod.CtrlCmd | KeyMod.Shift | KeyCode.Enter], run: commands.test },
    { id: 'diner.back', label: 'Go back', keybindings: [isMac ? KeyMod.WinCtrl | KeyCode.Minus : KeyMod.Alt | KeyCode.LeftArrow], run: commands.goBack },
    { id: 'diner.help', label: 'Show the most useful shortcuts', run: commands.help },
    { id: 'diner.copyDown', label: 'Copy line down', keybindings: [KeyMod.CtrlCmd | KeyMod.Shift | KeyCode.DownArrow], precondition: '!editorReadonly', run: (target) => target.trigger('keyboard', 'editor.action.copyLinesDownAction', null) },
    { id: 'diner.hints', label: 'Show or hide type hints in the code', run: (target) => { hasHints = !hasHints; target.updateOptions({ inlayHints: { enabled: hasHints ? 'on' : 'off' } }) } },
  ]
  const added = actions.map((action) => editor.addAction!(action))
  return () => { for (const action of added) action.dispose() }
}
