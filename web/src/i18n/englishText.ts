import en from './locales/en.json';
import { setEnglishText, type KeyedValues } from './keyedError';

// Apart from keyedError.ts so the sim worker, which throws keyed errors, does not carry the English bundle.

type Tree = { [k: string]: string | Tree };

export function englishText(key: string, values?: KeyedValues): string {
  let node: string | Tree | undefined = en;
  for (const part of key.split('.')) node = typeof node === 'object' ? node[part] : undefined;
  if (typeof node !== 'string') return key;
  return node.replace(/{{\s*([^}]+?)\s*}}/g, (whole, name: string) => {
    const v = values?.[name];
    if (v === undefined) return whole;
    return typeof v === 'object' ? englishText(v.key, v.values) : String(v);
  });
}

setEnglishText(englishText);
