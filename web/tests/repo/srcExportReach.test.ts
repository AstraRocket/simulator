import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

// Every src value export must be reached from another file through a real import: a named value import (not
// `import type`, not a `type` specifier), a namespace import, a re-export that is itself reached, or a dynamic
// `import()`. A dynamic import counts only the names read off it (`const { a } = await import(...)`,
// `(await import(...)).a`, or `m.a` on a variable holding it, also through a `load = () => import(...)` helper);
// when the names cannot be read (the module is passed on, spread or kept in an outer variable), it counts as a
// use of every export. A same-named identifier is not a use. Two findings:
// - test-only: reached from tests and from no other src file (and not used in its own file);
// - unreached: reached from no other file at all, so the export is dead or the keyword can go.

const web = fileURLToPath(new URL('../..', import.meta.url)).replace(/\\/g, '/');

const walk = (dir: string, ext: RegExp, out: string[] = []): string[] => {
  for (const entry of readdirSync(dir)) {
    if (entry === 'vendor' || entry === 'node_modules') continue;
    const full = posix.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, ext, out);
    else if (ext.test(entry)) out.push(full);
  }
  return out;
};

const TS = /\.(ts|tsx)$/;
const srcFiles = walk(`${web}src`, TS);
const testFiles = [...walk(`${web}tests`, TS), ...walk(`${web}e2e`, TS)];
// Build configs and scripts are not tests: what they import is a real use.
const toolFiles = [
  ...walk(`${web}scripts`, /\.(ts|mjs)$/),
  ...readdirSync(web)
    .filter((e) => /\.(ts|mjs)$/.test(e))
    .map((e) => `${web}${e}`),
];
const srcSet = new Set(srcFiles);
const testSet = new Set(testFiles);

type Kind = 'src' | 'test';
const kindOf = (f: string): Kind => (testSet.has(f) ? 'test' : 'src');

const parse = (f: string): ts.SourceFile =>
  ts.createSourceFile(
    f,
    readFileSync(f, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );

const resolve = (from: string, spec: string): string | undefined => {
  if (!spec.startsWith('.')) return undefined;
  const base = posix.normalize(posix.join(posix.dirname(from), spec.replace(/\?.*$/, '')));
  const bare = base.replace(/\.(js|mjs|ts|tsx)$/, '');
  for (const c of [base, `${bare}.ts`, `${bare}.tsx`, `${bare}/index.ts`, `${bare}/index.tsx`]) {
    if (srcSet.has(c) || (TS.test(c) && existsSync(c))) return c;
  }
  return undefined;
};

const ALL = '*';
const key = (file: string, name: string): string => `${file}#${name}`;

// Direct uses of `file#name` (or `file#*`) by kind, and forwards: `file#name` is used when the re-export is.
const uses = new Map<string, Set<Kind>>();
const forwards = new Map<string, string[]>();
const stars = new Map<string, string[]>();
const addUse = (k: string, kind: Kind): void => {
  const s = uses.get(k) ?? new Set<Kind>();
  s.add(kind);
  uses.set(k, s);
};
const addForward = (target: string, via: string): void => {
  forwards.set(target, [...(forwards.get(target) ?? []), via]);
};

const hasModifier = (n: ts.Node, kind: ts.SyntaxKind): boolean =>
  ts.canHaveModifiers(n) && (ts.getModifiers(n) ?? []).some((m) => m.kind === kind);

const bindingNames = (n: ts.BindingName): string[] =>
  ts.isIdentifier(n) ? [n.text] : n.elements.flatMap((e) => (ts.isOmittedExpression(e) ? [] : bindingNames(e.name)));

const unwrap = (n: ts.Node): ts.Node => {
  let p = n.parent;
  while (ts.isParenthesizedExpression(p) || ts.isAwaitExpression(p)) {
    n = p;
    p = n.parent;
  }
  return n;
};

// The names read off a module object bound to `name`: a destructuring pattern names them; a variable must only be
// read as `v.name` within `scope` (the file for a declaration, so same-named variables in other tests are included).
const namesFromBinding = (name: ts.BindingName, scope: ts.Node): string[] => {
  if (ts.isObjectBindingPattern(name)) {
    const names: string[] = [];
    for (const e of name.elements) {
      const prop = e.propertyName ?? e.name;
      if (e.dotDotDotToken || !ts.isIdentifier(prop)) return [ALL];
      names.push(prop.text);
    }
    return names;
  }
  if (!ts.isIdentifier(name)) return [ALL];
  const v = name.text;
  const names: string[] = [];
  let all = false;
  const visit = (x: ts.Node): void => {
    if (ts.isIdentifier(x) && x.text === v) {
      const q = x.parent;
      if (ts.isPropertyAccessExpression(q) && q.expression === x) names.push(q.name.text);
      else if (!((ts.isPropertyAccessExpression(q) && q.name === x) || (ts.isVariableDeclaration(q) && q.name === x))) {
        if (!(ts.isParameter(q) && q.name === x)) all = true;
      }
    }
    ts.forEachChild(x, visit);
  };
  visit(scope);
  return all ? [ALL] : names;
};

// The names read off the module an `import()` (or a call of a helper returning one) gives.
const namesReadOff = (n: ts.Node, sf: ts.SourceFile): string[] => {
  const outer = unwrap(n);
  const p = outer.parent;
  // Loaded for its side effects only.
  if (ts.isExpressionStatement(p)) return [];
  if (ts.isPropertyAccessExpression(p) && p.expression === outer) {
    if (p.name.text !== 'then') return [p.name.text];
    // `import(...).then((m) => m.a)` or `.then(({ a }) => a)`.
    const cb = ts.isCallExpression(p.parent) && p.parent.expression === p ? p.parent.arguments[0] : undefined;
    const param = cb && (ts.isArrowFunction(cb) || ts.isFunctionExpression(cb)) ? cb.parameters[0] : undefined;
    return param ? namesFromBinding(param.name, cb!) : [ALL];
  }
  if (!ts.isVariableDeclaration(p) || p.initializer !== outer) return [ALL];
  return namesFromBinding(p.name, sf);
};

// A helper that only returns the import (`const load = () => import(...)`, `async function load() { return await
// import(...) }`): the names are read where it is called.
const helperName = (call: ts.Node): string | undefined => {
  const outer = unwrap(call);
  let fn: ts.Node | undefined;
  if (ts.isArrowFunction(outer.parent) && outer.parent.body === outer) fn = outer.parent;
  else if (ts.isReturnStatement(outer.parent) && ts.isBlock(outer.parent.parent)) fn = outer.parent.parent.parent;
  if (!fn) return undefined;
  if (ts.isFunctionDeclaration(fn)) return fn.name?.text;
  if ((ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) && ts.isVariableDeclaration(fn.parent)) {
    return ts.isIdentifier(fn.parent.name) ? fn.parent.name.text : undefined;
  }
  return undefined;
};

const dynamicNames = (call: ts.CallExpression, sf: ts.SourceFile): string[] => {
  const helper = helperName(call);
  if (helper === undefined) return namesReadOff(call, sf);
  const names: string[] = [];
  let all = false;
  const visit = (x: ts.Node): void => {
    if (ts.isIdentifier(x) && x.text === helper) {
      const q = x.parent;
      if (ts.isCallExpression(q) && q.expression === x) names.push(...namesReadOff(q, sf));
      else if (!((ts.isFunctionDeclaration(q) || ts.isVariableDeclaration(q)) && q.name === x)) all = true;
    }
    ts.forEachChild(x, visit);
  };
  visit(sf);
  return all ? [ALL] : names;
};

type Exported = { name: string; local: string; forwarded: boolean; usedInFile?: boolean };
const exportsOf = new Map<string, Exported[]>();

const scan = (file: string): void => {
  const sf = parse(file);
  const kind = kindOf(file);
  const exported: Exported[] = [];
  const importedLocals = new Map<string, { target: string; name: string }>();

  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier)) {
      const target = resolve(file, st.moduleSpecifier.text);
      const clause = st.importClause;
      if (!target || !clause || clause.isTypeOnly) continue;
      if (clause.name) importedLocals.set(clause.name.text, { target, name: 'default' });
      const nb = clause.namedBindings;
      if (nb && ts.isNamespaceImport(nb)) addUse(key(target, ALL), kind);
      else if (nb) {
        for (const s of nb.elements) {
          if (!s.isTypeOnly) importedLocals.set(s.name.text, { target, name: (s.propertyName ?? s.name).text });
        }
      }
    } else if (ts.isExportDeclaration(st) && !st.isTypeOnly) {
      const target =
        st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier)
          ? resolve(file, st.moduleSpecifier.text)
          : undefined;
      const ec = st.exportClause;
      if (!ec) {
        if (target) stars.set(target, [...(stars.get(target) ?? []), file]);
      } else if (ts.isNamespaceExport(ec)) {
        exported.push({ name: ec.name.text, local: ec.name.text, forwarded: true });
        if (target) addForward(key(target, ALL), key(file, ec.name.text));
      } else {
        for (const s of ec.elements) {
          if (s.isTypeOnly) continue;
          const name = s.name.text;
          const local = (s.propertyName ?? s.name).text;
          if (st.moduleSpecifier) {
            exported.push({ name, local, forwarded: true });
            if (target) addForward(key(target, local), key(file, name));
          } else exported.push({ name, local, forwarded: false });
        }
      }
    } else if (ts.isExportAssignment(st) && !st.isExportEquals) {
      exported.push({ name: 'default', local: 'default', forwarded: false });
    } else if (hasModifier(st, ts.SyntaxKind.ExportKeyword) && !hasModifier(st, ts.SyntaxKind.DeclareKeyword)) {
      const dflt = hasModifier(st, ts.SyntaxKind.DefaultKeyword);
      if (ts.isVariableStatement(st)) {
        for (const d of st.declarationList.declarations) {
          for (const n of bindingNames(d.name)) exported.push({ name: n, local: n, forwarded: false });
        }
      } else if (ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isEnumDeclaration(st)) {
        const local = st.name?.text ?? 'default';
        exported.push({ name: dflt ? 'default' : local, local, forwarded: false });
      }
    }
  }

  // Count each local name's uses outside imports, export lists and declaration names.
  const localUses = new Map<string, number>();
  const visit = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n) || ts.isImportTypeNode(n)) return;
    if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const arg = n.arguments[0];
      const target = arg && ts.isStringLiteralLike(arg) ? resolve(file, arg.text) : undefined;
      if (target) for (const name of dynamicNames(n, sf)) addUse(key(target, name), kind);
    }
    if (ts.isIdentifier(n)) {
      const p = n.parent;
      const isName =
        ts.isExportSpecifier(p) ||
        (ts.isPropertyAccessExpression(p) && p.name === n) ||
        (ts.isQualifiedName(p) && p.right === n) ||
        ((ts.isPropertyAssignment(p) ||
          ts.isPropertyDeclaration(p) ||
          ts.isPropertySignature(p) ||
          ts.isMethodDeclaration(p) ||
          ts.isMethodSignature(p) ||
          ts.isEnumMember(p) ||
          ts.isJsxAttribute(p) ||
          ts.isGetAccessor(p) ||
          ts.isSetAccessor(p)) &&
          p.name === n) ||
        (ts.isBindingElement(p) && p.propertyName === n) ||
        ((ts.isVariableDeclaration(p) ||
          ts.isFunctionDeclaration(p) ||
          ts.isClassDeclaration(p) ||
          ts.isEnumDeclaration(p) ||
          ts.isBindingElement(p)) &&
          p.name === n &&
          exported.some((e) => e.local === n.text));
      if (!isName) localUses.set(n.text, (localUses.get(n.text) ?? 0) + 1);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);

  for (const [local, { target, name }] of importedLocals) {
    const reexport = exported.find((e) => !e.forwarded && e.local === local);
    if (reexport) {
      reexport.forwarded = true;
      addForward(key(target, name), key(file, reexport.name));
    }
    if ((localUses.get(local) ?? 0) > 0) addUse(key(target, name), kind);
  }
  if (srcSet.has(file) && !file.endsWith('.d.ts')) {
    exportsOf.set(
      file,
      exported.map((e) => ({ ...e, usedInFile: !e.forwarded && (localUses.get(e.local) ?? 0) > 0 })),
    );
  }
};

const usedKinds = (file: string, name: string, seen = new Set<string>()): Set<Kind> => {
  const out = new Set<Kind>();
  const k = key(file, name);
  if (seen.has(k)) return out;
  seen.add(k);
  for (const via of [k, key(file, ALL)]) {
    for (const kind of uses.get(via) ?? []) out.add(kind);
    for (const f of forwards.get(via) ?? []) {
      const [ff, fn] = [f.slice(0, f.lastIndexOf('#')), f.slice(f.lastIndexOf('#') + 1)];
      for (const kind of usedKinds(ff, fn, seen)) out.add(kind);
    }
  }
  if (name !== 'default') {
    for (const r of stars.get(file) ?? []) for (const kind of usedKinds(r, name, seen)) out.add(kind);
  }
  return out;
};

const findings = (): { testOnly: string[]; unreached: string[] } => {
  for (const f of [...srcFiles, ...testFiles, ...toolFiles]) scan(f);
  const testOnly: string[] = [];
  const unreached: string[] = [];
  for (const [file, exported] of exportsOf) {
    for (const e of exported) {
      const where = `${file.slice(web.length)}#${e.name}`;
      const kinds = usedKinds(file, e.name);
      if (kinds.size === 0) unreached.push(where);
      // A test reaching an export its own file also uses is testing an internal, which is fine.
      else if (!kinds.has('src') && !e.usedInFile) testOnly.push(where);
    }
  }
  return { testOnly: testOnly.sort(), unreached: unreached.sort() };
};

// Value exports only tests reach, kept on purpose. Each needs a reason.
const BASELINE = [
  // Swaps in the engine's JS build or a stub: initEngine downloads the WASM build from the site, which Node lacks.
  'src/engine/backends/openrocket/openRocketEngine.ts#__setEngineForTests',
  // Swaps in a kernel loaded from bytes: in Node there is no page to fetch the kernel from.
  'src/engine/backends/astra.ts#__setAstraKernelForTests',
  // The error a read astra does not answer would throw; the comparison skips it by name, so only tests construct it.
  'src/engine/astra/design.ts#AstraNotImplemented',
  // Clears the tool's inputs, kept for the session, so one test's entries do not reach the next.
  'src/components/tools/ejectionToolMemory.ts#forgetEjectionTool',
  // Clears the tool's inputs, kept for the session, so one test's entries do not reach the next.
  'src/components/tools/flutterToolMemory.ts#forgetFlutterTool',
  // Clears the tool's inputs, kept for the session, so one test's entries do not reach the next.
  'src/components/tools/landingEstimatorMemory.ts#forgetLandingEstimator',
  // Clears the dashboard's filter, sort and view, kept for the session.
  'src/components/tools/motorsToolMemory.ts#forgetMotorsTool',
  // Clears the tool's inputs, kept for the session, so one test's entries do not reach the next.
  'src/components/tools/parachuteToolMemory.ts#forgetParachuteTool',
  // Sets the open tool, kept for the session, back to the default.
  'src/components/tools/toolsPaneMemory.ts#forgetToolsPane',
  // Drops the cached help index per language, so a test with other stubbed pages builds a fresh one.
  'src/services/app/helpSearch.ts#resetHelpIndex',
  // Clears the answer cache, so each test's own stubbed answers are the ones read.
  'src/services/altimeterCloud/altimeterCloud.ts#resetAltimeterCloud',
  // Clears the answer cache and the request slot counter, so each test starts with no cached forecast and no wait.
  'src/services/weather/openMeteo.ts#resetWeatherState',
  // Swaps in a fetch: jsdom does not run the sandboxed frame the app fetches weather through.
  'src/services/weather/openMeteo.ts#setWeatherTransport',
  // Clears the fetched-font cache, so each test sees its own stubbed fetch called.
  'src/services/report/reportFonts.ts#resetReportFontsForTests',
  // Swaps in a store over in-memory storage or one that fails, in place of IndexedDB.
  'src/services/exports/templateStore.ts#setTemplateStore',
  // Swaps in a store over in-memory storage or one that fails, in place of IndexedDB.
  'src/services/flight/savedPlotStore.ts#setSavedPlotStore',
  // Swaps in a store over in-memory storage or one that fails, in place of IndexedDB.
  'src/services/materials/materialStore.ts#setMaterialStore',
  // Swaps in a store over in-memory storage, in place of IndexedDB.
  'src/services/motors/motorStore.ts#setMotorStore',
  // Swaps in a store over in-memory storage, in place of IndexedDB.
  'src/services/parts/presetStore.ts#setPresetStore',
  // Swaps in in-memory storage for the remembered bays, in place of IndexedDB.
  'src/services/storage/bayStore.ts#__setBayStoreForTests',
  // Swaps in storage and clears the in-memory images, so a test can stand for a new session on the same storage.
  'src/services/storage/decalStore.ts#__setDecalStoreForTests',
  // Swaps in a library over in-memory storage or one that fails, in place of IndexedDB.
  'src/services/storage/designLibrary.ts#setDesignLibrary',
  // Closes the shared connection and clears its state, so a test can delete the database and open it again.
  'src/services/storage/idbKeyValueStore.ts#__resetIdbForTests',
  // Swaps in a store over in-memory storage or one that fails, in place of IndexedDB.
  'src/services/storage/launchLocationStore.ts#setLaunchLocationStore',
];

// Value exports no other file reaches, kept on purpose. Each needs a reason.
const UNREACHED_BASELINE: string[] = [];

describe('src exports reached only from tests or their own file are a decision', () => {
  const { testOnly, unreached } = findings();

  it('adds no test-only export that is not in the baseline', () => {
    expect(testOnly.filter((e) => !BASELINE.includes(e))).toEqual([]);
  });

  it('keeps no baseline entry that is no longer test-only', () => {
    expect(BASELINE.filter((e) => !testOnly.includes(e))).toEqual([]);
  });

  it('adds no export reached from no other file that is not in the baseline', () => {
    expect(unreached.filter((e) => !UNREACHED_BASELINE.includes(e))).toEqual([]);
  });

  it('keeps no unreached baseline entry that another file now reaches', () => {
    expect(UNREACHED_BASELINE.filter((e) => !unreached.includes(e))).toEqual([]);
  });

  it('actually finds things, so a broken scan cannot pass as a clean repo', () => {
    expect(testOnly).toHaveLength(BASELINE.length);
    expect(srcFiles.length).toBeGreaterThan(200);
    expect(testFiles.length).toBeGreaterThan(200);
    expect(uses.size).toBeGreaterThan(1000);
  });
});
