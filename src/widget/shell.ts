/** The Windows side of the widget (widget/app.py). In a normal browser there is none, so the screen can be tested without it. */
export type Shell = {
  size(open: boolean): Promise<void>
  read(lines: string[], wait: number): Promise<void>
  stop(): Promise<void>
  story(id: string): Promise<void>
  quit(): Promise<void>
}
/** What Windows, a second start or JARVIS can ask of the screen. */
export type Asks = { show(aloud: boolean, wait: number): void; reading(n: number): void }
declare global { interface Window { pywebview?: { api?: Shell }; widget?: Asks } }

export const shell = <K extends keyof Shell>(name: K, ...args: Parameters<Shell[K]>) => {
  const f = window.pywebview?.api?.[name] as ((...a: unknown[]) => Promise<void>) | undefined
  void f?.(...args)
}
