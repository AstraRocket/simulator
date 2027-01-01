// The app's own .ork elements: the writers emit them and the passthrough must not copy them again. Named as desktop
// OpenRocket names its own, beside the tags they sit with, so it can adopt them as they are.
/** In a body tube: its ejection charge bays and their ground tests. */
export const BAYS_TAG = 'ejectionbays';
/**
 * In a deployment charge (a mass component): what it is wired to. `<order>` is `primary` or `backup`; `<device>` and
 * `<altimeter>` hold the `<id>` of the recovery device it deploys and of the altimeter that fires it.
 */
export const CHARGE_LINK_TAG = 'chargelink';
/**
 * In a mass component: it is the design's shear pins. `<count>`, `<size>` (`2-56`, `4-40` or `6-32`), `<strength>` (N
 * per pin, only when typed over the size's rated one) and `<ringdiameter>` (m, only when typed).
 */
export const SHEAR_PINS_TAG = 'shearpins';
/** In an altimeter or flight computer (a mass component): `true` for the backup unit. */
export const BACKUP_UNIT_TAG = 'isbackupunit';
/** In an altimeter or flight computer: `drogue` or `main` when it fires only that deployment. */
export const UNIT_ROLE_TAG = 'unitrole';
/** In a recovery device: `true` when the motor's ejection charge is its backup. */
export const MOTOR_BACKUP_TAG = 'ismotorbackup';
/** In a recovery device: `true` for the stage's main, beside OpenRocket's `isdrogue`. */
export const MAIN_TAG = 'ismain';
/** In a recovery device: the airframe joint its deployment opens. */
export const OPENS_TAG = 'deployjoint';
/** In the rocket: the kit maker, part number and dated revision log. */
export const NOTES_TAG = 'designnotes';
/** In the document: the flight plots saved with the design. */
export const PLOTS_TAG = 'flightplots';
/** In <conditions>: `rail` for a launch rail; absent is a rod, as desktop flies either. */
export const LAUNCHER_TAG = 'launchguide';
/** In any part but a stage: `true` when the app leaves the part out of every engine build. Desktop flies it. */
export const IGNORED_TAG = 'isignored';
/** On a part's `<finish>`: its typed surface roughness, m. Desktop flies the finish. */
export const ROUGHNESS_ATTRIBUTE = 'roughness';
