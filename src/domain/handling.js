// Published bare phone masses or a player-entered total including the case.
export const phones = Object.freeze({ 'iPhone 17': 177 });
export const minPhoneG = 50, maxPhoneG = 1000;
export const validMass = g => Number.isFinite(g) && g >= minPhoneG && g <= maxPhoneG;

// Approximate feel with a first-order response, not a delay queue. Only the
// accepted amount empties the virtual tool. Never infer mass from a sensor ID.
export function responseForMass(toolG, phoneG) {
  const known = validMass(phoneG) && Number.isFinite(toolG) && toolG > 0;
  return known ? Math.max(70,Math.min(220,100 * Math.sqrt(toolG / phoneG))) : 100;
}

export function handling(recipe, amount, phoneG) {
  const remainingMl = Math.max(0,recipe.loadMl - amount * recipe.mlPerUnit);
  const toolG = recipe.tareG + remainingMl * recipe.densityGPerMl;
  return { phoneG: validMass(phoneG) ? phoneG : null, toolG, remainingMl,
    responseMs: responseForMass(toolG,phoneG) };
}
