import { describe, expect, it } from 'vitest';
// @ts-expect-error - a plain .mjs build script helper, no types
import { declaredPackage, declaredTypeNames, shimChanges } from '../../../engine-java/extract/shimTrack.mjs';

type Pair = { upstream: string; shim: string | null };
type Change = { rel: string; why: string };
const names = declaredTypeNames as (text: string) => string[];
const pkg = declaredPackage as (text: string) => string | null;
const changes = shimChanges as (baseline: Map<string, Pair>, current: Map<string, Pair>) => Change[];

describe('the top-level types a Java file declares', () => {
  it('finds a plain declaration at the start of a line', () => {
    expect(names('package a.b;\n\npublic final class Databases {\n}\n')).toEqual(['Databases']);
  });

  it('finds one behind an annotation or a comment on the same line', () => {
    expect(names('@SuppressWarnings("all") public final class Databases {\n}\n')).toEqual(['Databases']);
    expect(names('/* a shim */ public class Application {}\n')).toEqual(['Application']);
  });

  it('finds an indented one', () => {
    expect(names('  public class ExtendedISAModel {\n  }\n')).toEqual(['ExtendedISAModel']);
  });

  it('finds every kind of type declaration', () => {
    expect(names('interface A {}\nenum B { X }\nrecord C(int x) {}\n@interface D {}\nabstract class E {}\n')).toEqual([
      'A',
      'B',
      'C',
      'D',
      'E',
    ]);
  });

  it('leaves out nested types', () => {
    expect(names('public class Outer {\n  static class Inner {}\n  enum Kind { A }\n}\n')).toEqual(['Outer']);
  });

  it('leaves out names in comments, strings, text blocks and class literals', () => {
    const text = [
      '// class Commented {}',
      '/** class InJavadoc */',
      '@Anno(Foo.class) public class Real {',
      '  String s = "class InString {";',
      '  String t = """',
      '    class InTextBlock {',
      '    """;',
      "  char c = '{';",
      '}',
    ].join('\n');
    expect(names(text)).toEqual(['Real']);
  });

  it('counts braces only in code, so an unbalanced brace in a literal does not hide the next type', () => {
    expect(names('class A { String s = "}"; }\nclass B {}\n')).toEqual(['A', 'B']);
    expect(names("class A { char c = '{'; }\nclass B {}\n")).toEqual(['A', 'B']);
    expect(names('class A { String t = """\n  {\n  """; }\nclass B {}\n')).toEqual(['A', 'B']);
  });

  it('reads a text block past an escaped triple quote', () => {
    expect(names('class A { String t = """\n  \\""" }\n  """; }\nclass B {}\n')).toEqual(['A', 'B']);
  });

  it('returns promptly on an unclosed text block full of escaped quotes', () => {
    const start = performance.now();
    names(`class A { String t = """${'\\"'.repeat(2000)}\n`);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe('the package a Java file declares', () => {
  it('is the package line in code, not one in a comment above it', () => {
    expect(pkg('/*\n   package old.place;\n*/\npackage info.openrocket.core;\n\nclass A {}\n')).toBe(
      'info.openrocket.core',
    );
  });

  it('is null for the default package', () => {
    expect(pkg('class A {}\n')).toBeNull();
  });
});

describe('which shimmed classes moved since SHIMS.txt recorded them', () => {
  const pair = (upstream: string, shim: string | null): Pair => ({ upstream, shim });
  const rel = 'info/openrocket/core/startup/Application.java';

  it('is none when both sides match', () => {
    expect(changes(new Map([[rel, pair('u1', 's1')]]), new Map([[rel, pair('u1', 's1')]]))).toEqual([]);
  });

  it('names an upstream class that moved', () => {
    expect(changes(new Map([[rel, pair('u1', 's1')]]), new Map([[rel, pair('u2', 's1')]]))).toEqual([
      { rel, why: 'upstream changed since this shim was reviewed' },
    ]);
  });

  it('names a shim that was edited', () => {
    expect(changes(new Map([[rel, pair('u1', 's1')]]), new Map([[rel, pair('u1', 's2')]]))).toEqual([
      { rel, why: 'our shim changed since it was reviewed' },
    ]);
  });

  it('names an entry recorded without the shim hash', () => {
    expect(changes(new Map([[rel, pair('u1', null)]]), new Map([[rel, pair('u1', 's1')]]))).toEqual([
      { rel, why: 'no shim hash recorded' },
    ]);
  });

  it('names a shim SHIMS.txt does not list', () => {
    expect(changes(new Map(), new Map([[rel, pair('u1', 's1')]]))).toEqual([{ rel, why: 'not in SHIMS.txt' }]);
  });

  it('names an entry whose shim no longer shadows anything', () => {
    expect(changes(new Map([[rel, pair('u1', 's1')]]), new Map())).toEqual([
      { rel, why: 'baseline entry has no shim (or upstream dropped the class)' },
    ]);
  });
});
