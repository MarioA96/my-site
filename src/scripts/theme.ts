/**
 * Theme engine — Strategy + Context + Observer, vanilla TS, zero dependencies.
 *
 * - **Strategy**: every theme is a registered `{ id, label, colorScheme,
 *   apply }` object. Colors live ONLY in CSS (`src/styles/theme.css`);
 *   strategies carry metadata and move the `data-theme` attribute. Adding a
 *   theme = one CSS block + one `register()` call — components never change.
 * - **Context**: `ThemeController` is the single facade. The source of truth
 *   is the `data-theme` attribute on `<html>` (no duplicated JS state that
 *   could drift out of sync).
 * - **Observer**: `subscribe(fn)` wraps the `themechange` CustomEvent and
 *   fires only when the theme really changed.
 *
 * Persistence: `localStorage` (key `theme`) inside try/catch — when storage
 * is blocked the theme lives in memory for the session. Cross-tab sync goes
 * through the native `storage` event (see Layout.astro).
 */

export interface ThemeStrategy {
  /** value stored in `data-theme`; also the CSS hook (`html[data-theme='…']`) */
  readonly id: string;
  /** human-readable label (a11y / future UI) */
  readonly label: string;
  /** appearance family — what the checkbox reflects */
  readonly colorScheme: 'dark' | 'light';
  /** applies the strategy to the document root */
  apply(root: HTMLElement): void;
}

/** localStorage key — shared with the inline anti-FOUC bootstrap. */
export const STORAGE_KEY = 'theme';

/** First visit (no stored state) and unknown ids always land here. */
export const DEFAULT_THEME = 'dark';

/** CSS-driven strategy: colors live in theme.css, only the attribute moves. */
function cssTheme(id: string, label: string, colorScheme: 'dark' | 'light'): ThemeStrategy {
  return {
    id,
    label,
    colorScheme,
    apply(root: HTMLElement) {
      root.setAttribute('data-theme', id);
    },
  };
}

export const darkTheme = cssTheme('dark', 'Oscuro', 'dark');
export const lightTheme = cssTheme('light', 'Claro', 'light');

function safeLocalStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // reading the global itself can throw (blocked cookies)
  }
}

export class ThemeController {
  readonly #root: HTMLElement;
  readonly #storage: Storage | null;
  readonly #strategies = new Map<string, ThemeStrategy>();
  #memory: string | null = null; // fallback while localStorage is blocked

  constructor(root: HTMLElement, storage: Storage | null = safeLocalStorage()) {
    this.#root = root;
    this.#storage = storage;
  }

  register(strategy: ThemeStrategy): this {
    this.#strategies.set(strategy.id, strategy);
    return this;
  }

  /** Current theme id — read from the DOM, never from a JS copy. */
  getTheme(): string {
    return this.#root.getAttribute('data-theme') ?? DEFAULT_THEME;
  }

  /** Appearance of the current theme ('dark' when the id is unknown). */
  getColorScheme(): 'dark' | 'light' {
    return this.#strategies.get(this.getTheme())?.colorScheme ?? 'dark';
  }

  /**
   * Apply + persist + notify. Unknown ids fall back to DEFAULT_THEME and
   * heal storage. Notifies ONLY when the id really changed.
   */
  setTheme(id: string): void {
    const known = this.#strategies.has(id);
    const next = known ? id : DEFAULT_THEME;
    const changed = next !== this.getTheme();
    if (!known) this.#persist(next); // stored id no longer exists → overwrite
    if (!changed) return;
    this.#strategies.get(next)?.apply(this.#root);
    this.#persist(next);
    this.#notify(next);
  }

  /** Flip the light/dark appearance (what the checkbox does). */
  toggle(): void {
    const target = this.getColorScheme() === 'light' ? 'dark' : 'light';
    const strategy = [...this.#strategies.values()].find((s) => s.colorScheme === target);
    if (strategy) this.setTheme(strategy.id);
  }

  /** Observer: subscribe to real changes; returns the unsubscribe function. */
  subscribe(fn: (id: string) => void): () => void {
    const handler = (event: Event) => fn((event as CustomEvent<string>).detail);
    this.#root.addEventListener('themechange', handler);
    return () => this.#root.removeEventListener('themechange', handler);
  }

  /**
   * Reconcile DOM with persisted state at boot: an id stored by an older
   * build (theme since removed) falls back to dark and storage is rewritten.
   */
  sync(): void {
    this.setTheme(this.#read() ?? this.getTheme());
  }

  /** Cross-tab sync — call with the native `storage` event fields. */
  handleStorage(key: string | null, newValue: string | null): void {
    if (key !== null && key !== STORAGE_KEY) return;
    this.setTheme(newValue ?? DEFAULT_THEME);
  }

  #read(): string | null {
    try {
      const stored = this.#storage?.getItem(STORAGE_KEY);
      if (stored) return stored;
    } catch {
      /* blocked mid-session → fall through to memory */
    }
    return this.#memory;
  }

  #persist(id: string): void {
    this.#memory = id;
    try {
      this.#storage?.setItem(STORAGE_KEY, id);
    } catch {
      /* blocked: the attribute keeps the theme alive for this session */
    }
  }

  #notify(id: string): void {
    this.#root.dispatchEvent(new CustomEvent('themechange', { detail: id, bubbles: true }));
  }
}

/** Controller with the built-in dark/light registry (metadata only). */
export function createThemeController(
  root: HTMLElement,
  storage?: Storage | null
): ThemeController {
  const controller = new ThemeController(root, storage);
  controller.register(darkTheme).register(lightTheme);
  return controller;
}
