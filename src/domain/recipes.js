export const COLOR_MODEL = 'warm-food-v2';
export const US_FL_OZ_ML = 29.5735295625;
// Single source of truth for the game, the hardware guide and the experimental skill.
// Viscosities are illustrative room-temperature values. A drop is a dispenser setting.
function recipe(value) {
  const { capacityMl, initialMl, mlPerUnit, portion, doseLimit = Infinity, viscosityMpaS,
    toolCapacityMl, loadMl, tareG, densityGPerMl, maxRate } = value;
  if (loadMl > toolCapacityMl || ![capacityMl,initialMl,mlPerUnit,portion,viscosityMpaS,
    toolCapacityMl,loadMl,tareG,densityGPerMl,maxRate].every(v => Number.isFinite(v) && v > 0))
    throw new Error('Invalid liquid or vessel setting');
  const room = (capacityMl - initialMl) / mlPerUnit;
  const max = Math.floor(Math.min(room,doseLimit,loadMl / mlPerUnit) / portion) * portion;
  if (!(max > 5)) throw new Error('Insufficient space for a daily order');
  return Object.freeze({ ...value, max, base: Object.freeze(value.base), add: Object.freeze(value.add) });
}
export const recipes = Object.freeze({
  eggs: recipe({ name: 'Two yolks', ingredient: 'soy sauce', base: [246,181,28], add: [62,27,7],
    vessel: 'Egg tray', tool: 'Soy dispenser', contents: 'two eggs', capacityMl: 120, initialMl: 100,
    toolCapacityMl: 150, tareG: 110, loadMl: 75, densityGPerMl: 1.16,
    viscosityMpaS: 2.7, unit: 'drops', mlPerUnit: .05, portion: 1, maxRate: 2, doseLimit: 30 }),
  coffee: recipe({ name: 'Morning coffee', ingredient: 'milk', base: [52,24,12], add: [255,242,214],
    vessel: '6 US fl oz cup', tool: 'Milk pitcher', contents: 'espresso', capacityMl: 6 * US_FL_OZ_ML, initialMl: 30,
    toolCapacityMl: 350, tareG: 250, loadMl: 150, densityGPerMl: 1.03,
    viscosityMpaS: 2, unit: 'ml', mlPerUnit: 1, portion: 1, maxRate: 10 })
});
export const filledMl = (recipe, amount) => recipe.initialMl + amount * recipe.mlPerUnit;
export function daily(mode, date) {
  const r = recipes[mode];
  if (!r || typeof date !== 'string') throw new Error('Invalid target');
  let h = 0;
  for (const c of date + mode) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  // Keep existing daily colours where they fit. Wrap oversized orders to a whole portion.
  const n = 3 + h % (mode === 'coffee' ? 175 : 25);
  const amount = mode === 'coffee' ? Math.round(n / 5) * 5 : n;
  return (amount - r.portion) % r.max + r.portion;
}
export function dayKey(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Singapore', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
export const dailyOrder = date => Number(date.slice(-2)) % 2 === 0 ? 'eggs' : 'coffee';
