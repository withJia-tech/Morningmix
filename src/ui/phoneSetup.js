import { phones, minPhoneG, maxPhoneG, handling } from '../domain/handling.js';
import { recipes, filledMl } from '../domain/recipes.js';
import { ACTIVE_STATES } from '../domain/motionRules.js';

// Session-only preference, shared across the player's two orders. No device fingerprint.
export function phoneSetup(root, options, motion) {
  const panel = root.querySelector('#phoneSetup');
  panel.innerHTML = `<summary>Phone &amp; grip <span></span></summary>
    <fieldset>
      <label>Phone weight
        <select id="phoneWeight">
          <option value="">Unknown · standard response</option>
          ${Object.entries(phones).map(([name,g]) => `<option value="${g}">${name} · ${g} g</option>`).join('')}
          <option value="custom">Enter weight with case</option>
        </select>
      </label>
      <label id="customWeight" hidden>Phone + case (g)
        <input id="grams" type="number" inputmode="decimal" min="${minPhoneG}" max="${maxPhoneG}" step="any" placeholder="Grams">
      </label>
      <label class="reach"><input type="checkbox" id="fitReach">Fit my reach</label>
    </fieldset>
    <p>Choose your phone or weigh it with its case. A heavier virtual pitcher takes longer to tip. Fit my reach adds a practice tilt and roll before pouring.</p>
    <div class="tool-info"></div>
    <small>Pause to change settings. Your choices clear on reload.</small>`;
  const select = panel.querySelector('select'), grams = panel.querySelector('#grams'),
    fit = panel.querySelector('#fitReach'), fieldset = panel.querySelector('fieldset');
  select.value = options.device;
  grams.value = options.grams;
  fit.checked = options.fit;
  let round;
  function update() {
    const custom = select.value === 'custom';
    panel.querySelector('#customWeight').hidden = !custom;
    grams.required = custom;
    grams.disabled = !custom;
    Object.assign(options,{ device:select.value, grams:grams.value, fit:fit.checked });
    const g = custom ? grams.valueAsNumber : Number(select.value);
    const recipe = recipes[round.mode], h = handling(recipe,round.amount,g);
    panel.querySelector('summary span').textContent = [
      h.phoneG ? h.phoneG + ' g' : 'Standard', h.responseMs.toFixed(0) + ' ms', fit.checked ? 'Fitted' : ''
    ].filter(Boolean).join(' · ');
    panel.querySelector('.tool-info').innerHTML = `
      <strong>${recipe.tool} · ${h.toolG.toFixed(1)} g</strong>
      <div>${h.remainingMl.toFixed(2)} ml ${recipe.ingredient} left · ${recipe.viscosityMpaS} mPa·s</div>
      <strong>${recipe.vessel} · ${recipe.capacityMl.toFixed(1)} ml</strong>
      <div>${filledMl(recipe,round.amount).toFixed(2)} ml total, including ${recipe.initialMl} ml of ${recipe.contents}</div>`;
    return { fit:fit.checked, massG:h.phoneG };
  }
  panel.oninput = update;
  root.querySelector('#motionButton').onclick = () => {
    if (fieldset.disabled) return motion();
    if (select.value === 'custom' && !grams.validity.valid) {
      panel.open = true; grams.reportValidity(); return;
    }
    panel.open = false;
    motion(update());
  };
  return state => {
    round = state.round;
    fieldset.disabled = ACTIVE_STATES.includes(state.motion) || round.finished;
    update();
  };
}
