import { KeyedError } from '../../../i18n/keyedError';
import { MAX_ARCHIVE_ENTRY_BYTES, MAX_STRIPPED_ORK_BYTES } from './importLimits';

const POINT_PATH = ['openrocket', 'simulations', 'simulation', 'flightdata', 'databranch', 'datapoint'];
const MAX_TAG_BYTES = 256 * 1024;
const MAX_DEPTH = 1024;

const LT = 0x3c;
const GT = 0x3e;
const SLASH = 0x2f;
const QUOTE = 0x22;
const APOS = 0x27;
const BANG = 0x21;
const QUESTION = 0x3f;

const ascii = (s: string): number[] => [...s].map((c) => c.charCodeAt(0));
const COMMENT = ascii('<!--');
const CDATA = ascii('<![CDATA[');

/** What is not an outline of the XML: any fault refuses the file as too large, as it was before. */
const tooLarge = (): KeyedError => new KeyedError('errors.file.archiveTooLarge');

class Sink {
  private bytes = new Uint8Array(1 << 16);
  size = 0;
  push(data: Uint8Array | readonly number[]): void {
    const need = this.size + data.length;
    if (need > MAX_ARCHIVE_ENTRY_BYTES) throw tooLarge();
    if (need > this.bytes.length) {
      const grown = new Uint8Array(Math.min(Math.max(need, this.bytes.length * 2), MAX_ARCHIVE_ENTRY_BYTES));
      grown.set(this.bytes.subarray(0, this.size));
      this.bytes = grown;
    }
    this.bytes.set(data, this.size);
    this.size = need;
  }
  result(): Uint8Array {
    return this.bytes.slice(0, this.size);
  }
}

const BOM = [0xef, 0xbb, 0xbf];
const outsideRoot = (chunk: Uint8Array, from: number, to: number): boolean => {
  for (let i = from; i < to; i++) {
    const b = chunk[i]!;
    if (b !== 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d && !BOM.includes(b)) return false;
  }
  return true;
};

type Section = { end: number[]; matched: number; keep: boolean };

/**
 * Streams a design's XML, inflated, and leaves out the text of every stored flight point
 * (`openrocket > simulations > simulation > flightdata > databranch > datapoint`). The markup stays, so the XML parser
 * still checks the document's structure. It reads bytes: UTF-8 never puts `<`, `>` or a quote inside a character. A
 * DOCTYPE, an unbalanced tag or a document cut short refuses the file.
 */
export function storedPointStripper() {
  const out = new Sink();
  const path: string[] = [];
  let inPoint = false;
  let raw = 0;
  let removed = 0;
  let tag: number[] | null = null;
  let quote = 0;
  let section: Section | null = null;

  const startsWith = (bytes: readonly number[], prefix: readonly number[]): boolean =>
    prefix.every((b, i) => bytes[i] === b);
  const couldBe = (bytes: readonly number[], prefix: readonly number[]): boolean =>
    bytes.every((b, i) => i >= prefix.length || prefix[i] === b);

  function closeTag(bytes: number[]): void {
    const closing = bytes[1] === SLASH;
    let at = closing ? 2 : 1;
    let name = '';
    while (at < bytes.length) {
      const b = bytes[at]!;
      if (b === GT || b === SLASH || b <= 0x20) break;
      name += String.fromCharCode(b);
      at++;
    }
    if (!name) throw tooLarge();
    if (closing) {
      if (path.pop() !== name) throw tooLarge();
    } else if (bytes[bytes.length - 2] !== SLASH) {
      path.push(name);
      if (path.length > MAX_DEPTH) throw tooLarge();
    }
    inPoint = path.length === POINT_PATH.length && POINT_PATH.every((p, i) => p === path[i]);
    out.push(bytes);
  }

  /** One more byte of a tag; a comment, CDATA section or processing instruction becomes a section once it is known. */
  function tagByte(t: number[], b: number): void {
    t.push(b);
    if (t.length > MAX_TAG_BYTES) throw tooLarge();
    if (t.length === 2 && b === QUESTION) {
      out.push(t);
      tag = null;
      section = { end: ascii('?>'), matched: 0, keep: true };
    } else if (t[1] === BANG) {
      if (startsWith(t, COMMENT)) {
        out.push(t);
        tag = null;
        section = { end: ascii('-->'), matched: 0, keep: true };
      } else if (startsWith(t, CDATA)) {
        if (inPoint) removed += t.length;
        else out.push(t);
        tag = null;
        section = { end: ascii(']]>'), matched: 0, keep: !inPoint };
      } else if (!couldBe(t, COMMENT) && !couldBe(t, CDATA)) {
        throw tooLarge();
      }
    } else if (quote) {
      if (b === quote) quote = 0;
    } else if (b === QUOTE || b === APOS) {
      quote = b;
    } else if (b === LT) {
      throw tooLarge();
    } else if (b === GT) {
      tag = null;
      closeTag(t);
    }
  }

  function push(chunk: Uint8Array): void {
    raw += chunk.length;
    if (raw > MAX_STRIPPED_ORK_BYTES) throw tooLarge();
    let at = 0;
    while (at < chunk.length) {
      if (section) {
        const start = at;
        while (at < chunk.length && section.matched < section.end.length) {
          const b = chunk[at++]!;
          section.matched = b === section.end[section.matched] ? section.matched + 1 : b === section.end[0] ? 1 : 0;
        }
        if (section.keep) out.push(chunk.subarray(start, at));
        else removed += at - start;
        if (section.matched === section.end.length) section = null;
        continue;
      }
      if (tag) {
        tagByte(tag, chunk[at++]!);
        continue;
      }
      const next = chunk.indexOf(LT, at);
      const end = next < 0 ? chunk.length : next;
      // Outside the root only white space (and a UTF-8 byte order mark) is XML, so anything else is no design.
      if (path.length === 0 && !outsideRoot(chunk, at, end)) throw tooLarge();
      if (inPoint) removed += end - at;
      else out.push(chunk.subarray(at, end));
      at = end;
      if (next >= 0) {
        tag = [LT];
        at++;
      }
    }
  }

  return {
    push,
    /** The XML without the points; null when there were none to leave out, so nothing was gained. */
    finish(): Uint8Array | null {
      if (tag || section || path.length) throw tooLarge();
      return removed > 0 ? out.result() : null;
    },
  };
}
