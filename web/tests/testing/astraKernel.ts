// The astra kernel the tests load from the vendored bytes, and designs built on it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildAstraDesign, type AstraDesign } from '../../src/engine/vendor/astra/design';
import { loadKernel, type AstraKernel } from '../../src/engine/vendor/astra/kernel';

/** The kernel's bytes, as engine-astra's build vendors them (by path: a jsdom test's import.meta.url is not a file). */
export const astraKernelBytes = () => readFileSync(join(__dirname, '../../public/engine/astra-kernel.wasm'));

let shared: Promise<AstraKernel> | null = null;

/** One kernel for a test file's designs. */
export function sharedAstraKernel(): Promise<AstraKernel> {
  shared ??= loadKernel(astraKernelBytes());
  return shared;
}

/** A design on `kernel`, warnings compared in `lengthUnit`. */
export function astraDesignOn(kernel: AstraKernel, tree: unknown, lengthUnit = 'cm'): AstraDesign {
  return buildAstraDesign(tree, { kernel, lengthUnit: () => lengthUnit });
}
