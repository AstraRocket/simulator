// The kernel's standard-atmosphere constants (`ExtendedISAModel`, `AtmosphericConditions`); the facade gives only
// `standardPressurePa`, and that is null before the kernel loads.

/** Dry air, J/(kg.K): `AtmosphericConditions.R`. */
export const R_AIR = 287.053;

/** Sea level, K: `ExtendedISAModel.STANDARD_TEMPERATURE`. */
export const ISA_TEMPERATURE_K = 288.15;

/** Sea level, Pa: `ExtendedISAModel.STANDARD_PRESSURE`. */
export const ISA_PRESSURE_PA = 101325;

/** m/s at `tK` kelvin: `AtmosphericConditions.getMachSpeed`, the kernel's linear fit, which is its Mach 1. */
export const speedOfSoundMs = (tK: number): number => 165.77 + 0.606 * tK;
