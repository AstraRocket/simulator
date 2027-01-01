import i18n from '../../i18n';
import { readDesignNotes } from './ork/orkDesignNotes';
import { xmlText as text } from './xmlUtil';
import { readDecimal } from './numberText';
import { syncAutoRadii } from '../design/autoRadius';
import { settleImported } from '../design/sizeRules';
import { findStages } from '../../tree/findParts';
import type { OrkImportResult } from './orkTypes';
import { parseOrkXml, unpackOrk } from './ork/importUnpack';
import { linkDecals } from './ork/importDecals';
import { readFlightPlots } from './ork/flightPlots';
import { readPhotoStudio } from './ork/photoStudio';
import { readCustomExpressions } from './ork/dataTypes';
import { readFlightConfigs, readStageActiveness, type OrkImportContext } from './ork/importConfigs';
import { readStages } from './ork/importReaders';
import { KNOWN_DOCUMENT_TAGS, KNOWN_ROCKET_TAGS, readPassthrough } from './ork/passthrough';
import { takeDocumentMaterials } from './ork/docMaterials';
import { readLaunchConditions } from './ork/importLaunch';
import { readSimulations } from './ork/importSimulations';
import { configNotes, ignoredNotes } from './ork/importNotes';
import { resolveChargeLinks } from './ork/orkCharges';
import { linkNamedCharges } from '../flight/chargeLegacy';
import { keyedNote, noteList, type ImportNote } from './importNote';
import { KeyedError, type Keyed } from '../../i18n/keyedError';

// eslint-disable-next-line complexity -- a flat sequence of reads from one document
export function importOrk(data: ArrayBuffer | string): OrkImportResult {
  const archive = unpackOrk(data);
  const doc = parseOrkXml(archive.xml);
  const rocketEl = doc.querySelector('openrocket > rocket');
  if (!rocketEl) throw new KeyedError('errors.file.notOrk');

  const name = text(rocketEl, ':scope > name') ?? i18n.t('library.untitled');
  const designer = text(rocketEl, ':scope > designer') ?? undefined;
  const kitName = text(rocketEl, ':scope > kitname') ?? undefined;
  const comment = text(rocketEl, ':scope > comment') ?? undefined;
  const revision = text(rocketEl, ':scope > revision') ?? undefined;
  const designType = text(rocketEl, ':scope > designtype')?.toLowerCase() ?? undefined;
  const refType = text(rocketEl, ':scope > referencetype')?.toLowerCase();
  const referenceType = refType && refType !== 'maximum' ? refType : undefined;
  const customRef = readDecimal(text(rocketEl, ':scope > customreference') ?? '');
  const customReference = Number.isFinite(customRef) && customRef > 0 ? customRef : undefined;
  const rocketExtra = readPassthrough(rocketEl, KNOWN_ROCKET_TAGS);
  const docEl = doc.querySelector('openrocket');
  // Before passthrough, so materials are not also carried as raw XML.
  const docMaterials = docEl ? takeDocumentMaterials(docEl) : { materials: [], skipped: 0 };
  const docExtra = docEl ? readPassthrough(docEl, KNOWN_DOCUMENT_TAGS) : undefined;
  const photoStudio = docEl ? readPhotoStudio(docEl) : undefined;
  const customExpressions = docEl ? readCustomExpressions(docEl) : [];
  const stages = Array.from(rocketEl.querySelectorAll(':scope > subcomponents > stage'));
  if (stages.length === 0) throw new KeyedError('errors.file.noStage');

  const { configEls, configs, chosenConfigId } = readFlightConfigs(rocketEl);
  const ctx: OrkImportContext = {
    configs,
    chosenConfigId,
    notes: [],
    ignored: new Set<string>(),
    motors: {},
    motor: undefined,
    nodeCount: 0,
    fileIds: new Map<string, string>(),
  };

  const simulations = readSimulations(doc);

  // Resolved now: downstream reads a plain radius, and an unresolved `auto` draws at a default.
  const read = syncAutoRadii({ name, components: readStages(ctx, stages) });
  // Links first, while each part still has the id the reader gave it; then charges an older file tells only by name.
  const linked = linkNamedCharges(resolveChargeLinks(settleImported(read, ctx.notes), ctx.fileIds ?? new Map()));
  const components = linked.components;
  if (components.every((s) => (s.children ?? []).length === 0)) {
    throw new KeyedError('errors.file.noComponents');
  }
  readStageActiveness(
    configEls,
    configs,
    findStages({ name, components }).map((n) => n.id as string),
  );
  const decals = linkDecals(components, archive.others);
  const dropped = [...archive.others.keys()].filter((n) => !decals.used.has(n));
  const { notes, ignored } = ctx;
  notes.push(...versionNotes(doc));
  notes.push(...ignoredNotes(ignored));
  notes.push(...configNotes(rocketEl, configs));
  if (decals.missing.length) {
    notes.push(
      keyedNote('importNote.decalsMissing', {
        items: noteList(decals.missing.slice(0, 6), { more: decals.missing.length > 6 }),
      }),
    );
  }
  notes.push(...archiveNotes(doc, dropped));
  if (docMaterials.skipped) {
    notes.push(keyedNote('importNote.docMaterialsSkipped', { count: docMaterials.skipped }));
  }
  // The bridge always measures calibers against the widest body tube, so the margin can differ.
  if (referenceType) notes.push(keyedNote('importNote.referenceType', { type: referenceType }));
  const lookupSims = simulations.filter((s) => s.unreadableLookup).map((s) => s.name);
  if (lookupSims.length) notes.push(keyedNote('importNote.lookupTables', { names: noteList(lookupSims) }));
  const tabledSims = simulations.filter((s) => s.aeroTables).map((s) => s.name);
  if (tabledSims.length) notes.push(keyedNote('importNote.aeroTables', { names: noteList(tabledSims) }));

  const launch = readLaunchConditions(doc);

  return {
    name,
    tree: {
      name,
      components,
      ...(designer ? { designer } : {}),
      ...(kitName ? { kitName } : {}),
      ...(comment ? { comment } : {}),
      ...(revision ? { revision } : {}),
      ...readDesignNotes(rocketEl),
      ...(designType ? { designType } : {}),
      ...(referenceType ? { referenceType } : {}),
      ...(customReference !== undefined ? { customReference } : {}),
      ...(rocketExtra ? { xmlExtra: rocketExtra } : {}),
      ...(docExtra ? { docExtra } : {}),
      ...(docMaterials.materials.length ? { documentMaterials: docMaterials.materials } : {}),
      ...(photoStudio ? { photoStudio } : {}),
      ...(customExpressions.length ? { customExpressions } : {}),
      ...(docEl ? readFlightPlots(docEl) : {}),
    },
    motor: ctx.motor,
    motors: ctx.motors,
    configs,
    chosenConfigId,
    ignored: [...ignored],
    notes,
    ...(launch ? { launch } : {}),
    ...(simulations.length ? { simulations } : {}),
    ...(archive.motorFiles.length ? { embeddedMotors: archive.motorFiles } : {}),
    ...(decals.images.length ? { decalImages: decals.images } : {}),
  };
}

/** Desktop's `DocumentConfig.SUPPORTED_VERSIONS`. */
const SUPPORTED_ORK_VERSIONS: ReadonlySet<string> = new Set([
  '1.0',
  '1.1',
  '1.2',
  '1.3',
  '1.4',
  '1.5',
  '1.6',
  '1.7',
  '1.8',
  '1.9',
  '1.10',
  '1.11',
]);

function versionNotes(doc: Document): ImportNote[] {
  const root = doc.querySelector('openrocket');
  const version = root?.getAttribute('version')?.trim() || null;
  if (version !== null && SUPPORTED_ORK_VERSIONS.has(version)) return [];
  const creator = root?.getAttribute('creator')?.trim();
  if (version && creator) return [keyedNote('importNote.versionUnsupportedBy', { version, creator })];
  if (version) return [keyedNote('importNote.versionUnsupported', { version })];
  if (creator) return [keyedNote('importNote.versionMissingBy', { creator })];
  return [keyedNote('importNote.versionMissing')];
}

const EXTENSION_NAMES: Readonly<Record<string, string | { key: string }>> = {
  AirStart: { key: 'importNote.extensionName.airStart' },
  RollControl: 'Roll Control',
  StopSimulation: 'Stop Simulation',
  PrintSimulation: 'Print Simulation Values',
  DampingMoment: 'Damping moment coefficient (Cdm) (built-in)',
  JavaCode: { key: 'importNote.extensionName.javaCode' },
  ScriptingExtension: { key: 'importNote.extensionName.script' },
};

/** Desktop's extensions the Astra engine flies (services/flight/flightExtensions.ts). */
const ASTRA_EXTENSIONS = new Set(['AirStart', 'StopSimulation', 'RollControl']);

function extensionName(id: string, el: Element): string | Keyed {
  const cls = id.trim().split('.').pop() || 'unnamed';
  // Own keys only: "constructor" from the file must not read Object.prototype.
  const name = Object.hasOwn(EXTENSION_NAMES, cls) ? EXTENSION_NAMES[cls]! : cls;
  if (typeof name === 'string') return name;
  const language =
    [...el.querySelectorAll(':scope > entry')].find((e) => e.getAttribute('key') === 'language')?.textContent?.trim() ||
    'JavaScript';
  return { key: name.key, values: { language } };
}

function archiveNotes(doc: Document, dropped: string[]): ImportNote[] {
  const out: ImportNote[] = [];
  const extensions = [
    ...doc.querySelectorAll(
      'openrocket > simulations > simulation > extension, openrocket > simulations > simulation > listener',
    ),
  ];
  // The Astra engine flies these two; every other extension runs in no engine here.
  const isAstraFlown = (e: Element) =>
    e.tagName.toLowerCase() === 'extension' &&
    ASTRA_EXTENSIONS.has((e.getAttribute('extensionid') ?? '').trim().split('.').pop() ?? '');
  const namesOf = (list: Element[]) => {
    const seen = new Set<string>();
    return list
      .map((e) => extensionName(e.getAttribute('extensionid') ?? e.textContent ?? '', e))
      .filter((n) => {
        const id = JSON.stringify(n);
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
  };
  const astra = extensions.filter(isAstraFlown);
  const others = extensions.filter((e) => !isAstraFlown(e));
  if (astra.length) out.push(keyedNote('importNote.astraExtensions', { names: noteList(namesOf(astra)) }));
  if (others.length) out.push(keyedNote('importNote.extensions', { names: noteList(namesOf(others)) }));
  if (dropped.length) {
    out.push(keyedNote('importNote.notRead', { items: noteList(dropped.slice(0, 6), { more: dropped.length > 6 }) }));
  }
  if (doc.querySelector('openrocket > docprefs > *')) {
    out.push(keyedNote('importNote.noEditor', { items: noteList(['docprefs']) }));
  }
  return out;
}
