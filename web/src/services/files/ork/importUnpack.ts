import { Gunzip, Inflate, Unzip, UnzipPassThrough, strFromU8, type UnzipDecoder } from 'fflate';
import { decodeFileText } from '../decodeText';
import { parseXmlText } from '../xmlUtil';
import {
  MAX_ARCHIVE_ENTRIES,
  MAX_ARCHIVE_ENTRY_BYTES,
  MAX_ARCHIVE_TOTAL_BYTES,
  MAX_GZIP_MEMBERS,
} from './importLimits';
import { KeyedError } from '../../../i18n/keyedError';
import { storedPointStripper } from './storedPoints';

export type OrkArchive = {
  xml: string;
  motorFiles: string[];
  /** Every other member, by path; the design's decal images are among them. */
  others: Map<string, Uint8Array>;
};

export const isGzip = (bytes: Uint8Array): boolean => bytes[0] === 0x1f && bytes[1] === 0x8b;

export const isZip = (bytes: Uint8Array): boolean => bytes[0] === 0x50 && bytes[1] === 0x4b;

/** fflate inflates all it is given before reporting output; at ~1032:1 a slice yields ~1 MiB. */
const INFLATE_SLICE = 1024;

function feed(push: (chunk: Uint8Array, final: boolean) => void, bytes: Uint8Array): void {
  if (bytes.length === 0) {
    push(bytes, true);
    return;
  }
  for (let at = 0; at < bytes.length; at += INFLATE_SLICE) {
    const end = Math.min(at + INFLATE_SLICE, bytes.length);
    push(bytes.subarray(at, end), end === bytes.length);
  }
}

function joined(chunks: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

// fflate recopies unconsumed input on every push (quadratic); valid DEFLATE holds back at most 65,535 bytes plus framing.
const MAX_INPUT_WITHOUT_OUTPUT = 128 * 1024;

function stallGuard(push: (chunk: Uint8Array, final: boolean) => void) {
  let sinceOutput = 0;
  return {
    produced: () => {
      sinceOutput = 0;
    },
    push: (chunk: Uint8Array, final: boolean) => {
      sinceOutput += chunk.length;
      if (sinceOutput > MAX_INPUT_WITHOUT_OUTPUT) throw new KeyedError('errors.file.archiveCorrupt');
      push(chunk, final);
    },
  };
}

function gunzipCapped(bytes: Uint8Array, strip = false): Uint8Array {
  const sink = memberSink(strip, () => {});
  const stream = new Gunzip((chunk) => {
    if (chunk.length) guard.produced();
    sink.push(chunk);
  });
  let members = 1;
  stream.onmember = () => {
    if (++members > MAX_GZIP_MEMBERS) throw new KeyedError('errors.file.archiveTooManyEntries');
  };
  const guard = stallGuard((chunk, final) => stream.push(chunk, final));
  feed(guard.push, bytes);
  return sink.result();
}

/**
 * One member's inflated bytes, held to MAX_ARCHIVE_ENTRY_BYTES; `count` sees what is kept, for the archive's total.
 * With `strip` the stored flight points are left out as it inflates (`storedPointStripper`), for a design too large
 * to read whole. A design with no flight points to leave out is refused.
 */
function memberSink(strip: boolean, count: (kept: Uint8Array) => void) {
  if (strip) {
    const stripper = storedPointStripper();
    return {
      push: (data: Uint8Array) => stripper.push(data),
      result: () => {
        const kept = stripper.finish();
        if (!kept) throw new KeyedError('errors.file.archiveTooLarge');
        count(kept);
        return kept;
      },
    };
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  return {
    push: (data: Uint8Array) => {
      size += data.length;
      if (size > MAX_ARCHIVE_ENTRY_BYTES) throw new KeyedError('errors.file.archiveTooLarge');
      count(data);
      chunks.push(data);
    },
    result: () => joined(chunks),
  };
}

const isTooLarge = (e: unknown): boolean => e instanceof KeyedError && e.key === 'errors.file.archiveTooLarge';

/** First as it is, so a design under the caps reads byte for byte; then without its stored flight points. */
function orStripped<T>(read: (strip: boolean) => T): T {
  try {
    return read(false);
  } catch (e) {
    if (!isTooLarge(e)) throw e;
    try {
      return read(true);
    } catch (again) {
      throw again instanceof KeyedError ? again : e;
    }
  }
}

class GuardedInflate implements UnzipDecoder {
  static compression = 8;
  ondata: UnzipDecoder['ondata'] = () => {};
  private readonly inflate = new Inflate((data, final) => {
    if (data.length) this.guard.produced();
    this.ondata(null, data, final);
  });
  private readonly guard = stallGuard((chunk, final) => this.inflate.push(chunk, final));
  push(chunk: Uint8Array, final: boolean): void {
    this.guard.push(chunk, final);
  }
}

/**
 * Caps count inflated bytes, not declared sizes. An unsigned data descriptor (APPNOTE 4.3.9.3)
 * throws fflate's streaming reader off, so a failed stream is reread via the central directory.
 * A file cut off inside a later member streams without an error and without that member, so a
 * streamed read counts only when the directory is there and names as many members.
 */
function unzipCapped(bytes: Uint8Array, strip = false): Map<string, Uint8Array> {
  try {
    const streamed = unzipStreaming(bytes, strip);
    if (streamed.size === directoryCount(bytes)) return streamed;
  } catch (e) {
    if (e instanceof KeyedError && e.key !== 'errors.file.archiveCorrupt') throw e;
  }
  try {
    return unzipFromDirectory(bytes, strip);
  } catch (e) {
    if (e instanceof KeyedError) throw e;
    throw new KeyedError('errors.file.archiveCorrupt');
  }
}

/** With `strip`, the design member (`.ork`) leaves out its stored flight points. */
function memberCounter(strip: boolean) {
  let entryCount = 0;
  let total = 0;
  return {
    entry: (name: string) => {
      if (++entryCount > MAX_ARCHIVE_ENTRIES) throw new KeyedError('errors.file.archiveTooManyEntries');
      return memberSink(strip && name.toLowerCase().endsWith('.ork'), (kept) => {
        total += kept.length;
        if (total > MAX_ARCHIVE_TOTAL_BYTES) throw new KeyedError('errors.file.archiveTooLarge');
      });
    },
  };
}

function unzipStreaming(bytes: Uint8Array, strip: boolean): Map<string, Uint8Array> {
  const members = new Map<string, Uint8Array>();
  const counter = memberCounter(strip);
  const unzip = new Unzip((file) => {
    const sink = counter.entry(file.name);
    file.ondata = (err, data, final) => {
      if (err) throw err;
      sink.push(data);
      if (final) members.set(file.name, sink.result());
    };
    file.start();
  });
  unzip.register(UnzipPassThrough);
  unzip.register(GuardedInflate);
  try {
    feed((chunk, final) => unzip.push(chunk, final), bytes);
  } catch (e) {
    if (e instanceof KeyedError) throw e;
    throw new KeyedError('errors.file.archiveCorrupt');
  }
  return members;
}

const EOCD_SIG = 0x06054b50;
const EOCD_SIZE = 22;
const MAX_COMMENT = 0xffff;

/** The end-of-central-directory record's offset; a file cut short has none. */
function endOfDirectory(view: DataView): number {
  for (let at = view.byteLength - EOCD_SIZE; at >= Math.max(0, view.byteLength - EOCD_SIZE - MAX_COMMENT); at--) {
    if (view.getUint32(at, true) === EOCD_SIG) return at;
  }
  throw new KeyedError('errors.file.archiveCorrupt');
}

function directoryCount(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return view.getUint16(endOfDirectory(view) + 10, true);
}

function unzipFromDirectory(bytes: Uint8Array, strip: boolean): Map<string, Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const corrupt = () => new KeyedError('errors.file.archiveCorrupt');
  const eocd = endOfDirectory(view);
  const count = view.getUint16(eocd + 10, true);
  if (count > MAX_ARCHIVE_ENTRIES) throw new KeyedError('errors.file.archiveTooManyEntries');
  const members = new Map<string, Uint8Array>();
  const counter = memberCounter(strip);
  let at = view.getUint32(eocd + 16, true);
  for (let i = 0; i < count; i++) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) throw corrupt();
    const flags = view.getUint16(at + 8, true);
    const method = view.getUint16(at + 10, true);
    const csize = view.getUint32(at + 20, true);
    const nameLen = view.getUint16(at + 28, true);
    const next = at + 46 + nameLen + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    if (next > bytes.length || local + 30 > bytes.length || view.getUint32(local, true) !== 0x04034b50) {
      throw corrupt();
    }
    const name = strFromU8(bytes.subarray(at + 46, at + 46 + nameLen), (flags & 0x800) === 0);
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    if (start + csize > bytes.length) throw corrupt();
    const data = bytes.subarray(start, start + csize);
    const sink = counter.entry(name);
    if (method === 0) {
      sink.push(data);
    } else if (method === 8) {
      let ended = false;
      const inflate = new GuardedInflate();
      inflate.ondata = (err, out, final) => {
        if (err) throw err;
        sink.push(out);
        if (final) ended = true;
      };
      feed((chunk, final) => inflate.push(chunk, final), data);
      if (!ended) throw corrupt();
    } else throw corrupt();
    members.set(name, sink.result());
    at = next;
  }
  return members;
}

// Desktop's own file-browser images (26.11 writes both); they hold nothing of the design.
const PREVIEW_IMAGES = new Set(['preview.png', 'thumbnail.png']);

/** Only one gzip layer is unwrapped, as `GeneralRocketLoader.loadStep1` does. */
export function unpackOrk(data: ArrayBuffer | string, gunzipped = false): OrkArchive {
  if (typeof data === 'string') return { xml: data, motorFiles: [], others: new Map() };
  const bytes = new Uint8Array(data);
  if (!gunzipped && isGzip(bytes)) {
    let inner: Uint8Array;
    try {
      inner = orStripped((strip) => gunzipCapped(bytes, strip));
    } catch (e) {
      if (e instanceof KeyedError) throw e;
      throw new KeyedError('errors.file.archiveCorrupt');
    }
    return unpackOrk(inner.buffer.slice(inner.byteOffset, inner.byteOffset + inner.byteLength) as ArrayBuffer, true);
  }
  if (isZip(bytes)) {
    const entries = orStripped((strip) => unzipCapped(bytes, strip));
    const names = [...entries.keys()];
    const named = (ext: string) => names.find((n) => n.toLowerCase().endsWith(ext));
    const entryName = named('.ork') ?? named('.rkt') ?? names[0];
    const entry = entryName ? entries.get(entryName) : undefined;
    if (!entry) throw new KeyedError('errors.file.archiveEmpty');
    const motorFiles: string[] = [];
    const others = new Map<string, Uint8Array>();
    for (const [name, data] of entries) {
      if (name === entryName) continue;
      // Any `.rse`: the `thrustcurves/` folder is only a convention.
      if (name.toLowerCase().endsWith('.rse')) motorFiles.push(decodeFileText(data));
      else if (!PREVIEW_IMAGES.has(name)) others.set(name, data);
    }
    return { xml: decodeFileText(entry), motorFiles, others };
  }
  return { xml: decodeFileText(bytes), motorFiles: [], others: new Map() };
}

export function parseOrkXml(xml: string, format: '.ork' | '.rkt' = '.ork'): Document {
  // OpenRocket writes a single-quoted XML declaration; some parsers reject it. `\s` takes a BOM too.
  xml = xml.replace(/^\s*<\?xml[^?]*\?>/, '');
  return parseXmlText(xml, format);
}
