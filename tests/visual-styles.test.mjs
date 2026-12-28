import test from 'node:test';
import assert from 'node:assert/strict';
import {visualPrefs,visualStyle,visualModes,paletteStops,PALETTES,VISUALS} from '../www/themes.js';

test('every visualization offers a main mode plus at least two more', () => {
  for (const v of VISUALS.filter(v => !['auto', 'off'].includes(v.id))) {
    const ids = visualModes(v.id).map(m => m.id);
    assert.equal(ids[0], 'main', v.id);
    assert.ok(ids.length >= 3, v.id);
  }
});

test('palettes are simple gradients and "theme" follows the app theme', () => {
  assert.equal(paletteStops('theme'), null);
  for (const p of PALETTES.filter(p => p.stops)) assert.ok(p.stops.length >= 2, p.id);
});

test('per-style options are remembered per visualization and sanitized', () => {
  const p = visualPrefs({visualizer: 'bands', visualStyles: {bands: {palette: 'fire', mode: 'mirror'}, wave: {mode: 'mirror'}, bogus: {palette: 'fire'}}});
  assert.deepEqual(visualStyle(p, 'bands'), {palette: 'fire', mode: 'mirror'});
  assert.deepEqual(visualStyle(p, 'wave'), {palette: 'theme', mode: 'main'}, 'mirror is not a wave mode');
  assert.equal(p.visualStyles.bogus, undefined);
  assert.deepEqual(visualStyle(visualPrefs({}), 'stars'), {palette: 'theme', mode: 'main'});
});
