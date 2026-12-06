// Development only (stored engine preference `compare`): OpenRocket with a checker. Every design read, checkExpressions and the motor
// statistics and similarity run on both backends, the reference answers, and any difference beyond the bands is
// reported; the backend's other reads are the reference's alone. A read the candidate does not implement yet
// (AstraNotImplemented) is skipped, not reported; any other failure, a kernel not loaded (AstraKernelUnavailable)
// included, is reported. Doubles the work, so it is never offered to users.
import { compareResults, type Bands, type Difference } from '../compareResults';
import type { EngineBackend, EngineDesign } from '../contract';

/** A design's read, or one of the backend's own that both answer. */
export type ComparedRead = keyof EngineDesign | 'checkExpressions' | 'motorStatistics' | 'motorSimilarity';

export type CompareReport = (method: ComparedRead, differences: Difference[]) => void;

/** Kernel part keys are fresh per build, so two builds of one design never share them. */
const withoutKeys = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value ?? null), (k, v: unknown) => (k === 'key' ? undefined : v));

/** One read on both: the reference answers, and the candidate's differences beyond the bands are reported. */
function compareRead<S, T>(
  ref: S,
  other: S,
  method: ComparedRead,
  read: (on: S) => T,
  bands: Bands,
  report: CompareReport,
): T {
  const answer = read(ref);
  let otherAnswer: unknown;
  try {
    otherAnswer = read(other);
  } catch (e) {
    if (e instanceof Error && e.name === 'AstraNotImplemented') return answer;
    otherAnswer = { error: e instanceof Error ? e.message : String(e) };
  }
  const differences = compareResults(withoutKeys(answer), withoutKeys(otherAnswer), bands);
  if (differences.length) report(method, differences);
  return answer;
}

function compareDesign(ref: EngineDesign, other: EngineDesign, bands: Bands, report: CompareReport): EngineDesign {
  const both = <T>(method: keyof EngineDesign, read: (d: EngineDesign) => T): T =>
    compareRead(ref, other, method, read, bands, report);
  return {
    setMotorById: (id, motor) => {
      ref.setMotorById(id, motor);
      other.setMotorById(id, motor);
    },
    setMotorIgnitionById: (id, event, delayS) => {
      ref.setMotorIgnitionById(id, event, delayS);
      other.setMotorIgnitionById(id, event, delayS);
    },
    setStageActiveById: (id, active) => {
      ref.setStageActiveById(id, active);
      other.setStageActiveById(id, active);
    },
    setRogersKbf: (enabled) => {
      ref.setRogersKbf(enabled);
      other.setRogersKbf(enabled);
    },
    setSupersonicAero: (enabled) => {
      ref.setSupersonicAero(enabled);
      other.setSupersonicAero(enabled);
    },
    setStubbyNoseFloor: (enabled) => {
      ref.setStubbyNoseFloor(enabled);
      other.setStubbyNoseFloor(enabled);
    },
    staticInfo: () => both('staticInfo', (d) => d.staticInfo()),
    componentInfo: (id) => both('componentInfo', (d) => d.componentInfo(id)),
    componentMasses: () => both('componentMasses', (d) => d.componentMasses()),
    stageFigures: () => both('stageFigures', (d) => d.stageFigures()),
    aeroSweep: (options) => both('aeroSweep', (d) => d.aeroSweep(options)),
    worstThetaDeg: (mach, aoaDeg) => both('worstThetaDeg', (d) => d.worstThetaDeg(mach, aoaDeg)),
    simulate: (options) => {
      // A flight's own Rogers Kbf choice stays on OpenRocket's design afterward; the candidate follows it.
      if (options?.rogersKbf !== undefined) other.setRogersKbf(options.rogersKbf);
      if (options?.supersonicAero !== undefined) other.setSupersonicAero(options.supersonicAero);
      if (options?.stubbyNoseFloor !== undefined) other.setStubbyNoseFloor(options.stubbyNoseFloor);
      return both('simulate', (d) => d.simulate(options));
    },
  };
}

/** Loads both and reports the reference's id; settings reach both, so they evaluate the same question. */
export function compareBackend(
  reference: EngineBackend,
  candidate: EngineBackend,
  bands: Bands,
  report: CompareReport,
): EngineBackend {
  return {
    ...reference,
    load: async (onStatus) => {
      const [id] = await Promise.all([reference.load(onStatus, 'auto'), candidate.load()]);
      return id;
    },
    // Either one lost is the pair lost; the next load waits for both again.
    onLost: (listener) => {
      const offs = [reference.onLost(listener), candidate.onLost(listener)];
      return () => {
        for (const off of offs) off();
      };
    },
    setLengthUnit: (symbol) => {
      reference.setLengthUnit(symbol);
      candidate.setLengthUnit(symbol);
    },
    setRogersKbfDefault: (enabled) => {
      reference.setRogersKbfDefault(enabled);
      candidate.setRogersKbfDefault(enabled);
    },
    setSupersonicAeroDefault: (enabled) => {
      reference.setSupersonicAeroDefault(enabled);
      candidate.setSupersonicAeroDefault(enabled);
    },
    setStubbyNoseFloorDefault: (enabled) => {
      reference.setStubbyNoseFloorDefault(enabled);
      candidate.setStubbyNoseFloorDefault(enabled);
    },
    reset: () => {
      reference.reset();
      candidate.reset();
    },
    build: (tree) => compareDesign(reference.build(tree), candidate.build(tree), bands, report),
    checkExpressions: (list) =>
      compareRead(reference, candidate, 'checkExpressions', (b) => b.checkExpressions(list), bands, report),
    motorStatistics: (curve) =>
      compareRead(reference, candidate, 'motorStatistics', (b) => b.motorStatistics(curve), bands, report),
    motorSimilarity: (a, b) =>
      compareRead(reference, candidate, 'motorSimilarity', (on) => on.motorSimilarity(a, b), bands, report),
  };
}
