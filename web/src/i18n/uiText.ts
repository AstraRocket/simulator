// The UI language for code the sim worker shares with the page. That code reads it here rather than importing
// `./index`, so the worker does not carry i18next and the English bundle (simWorkerImports.test.ts holds it so).
// The page registers i18next when `./index` loads; the worker never does, and gets keys and English number formats.

type Translate = (key: string, values?: Record<string, unknown>) => string;

let translate: Translate = (key) => key;
let language: () => string = () => 'en';

export function setUiText(t: Translate, lang: () => string): void {
  translate = t;
  language = lang;
}

/** i18next's `t` once the page has loaded it; the key itself where it has not (the sim worker). */
export const uiT: Translate = (key, values) => translate(key, values);

/** The UI's resolved language, for Intl formats; 'en' where i18next is not loaded. */
export const uiLanguage = (): string => language();
