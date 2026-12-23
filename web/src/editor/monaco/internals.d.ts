/** Two parts of Monaco that work but come without types. */
declare module 'monaco-editor/platform/storage/common/storage.js' {
  export type Storage = { store(key: string, value: unknown, scope: number, target: number): void }
  export const IStorageService: { type: Storage }
}
declare module 'monaco-editor/editor/standalone/browser/standaloneServices.js' {
  export const StandaloneServices: { get<T>(id: { type: T }): T }
}
