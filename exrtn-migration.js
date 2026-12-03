/* EXRTN migration package helpers.
 * This file never writes to storage. It only packages and verifies a backup.
 */
(() => {
  'use strict';
  const countsFor = data => ({
    workouts: Array.isArray(data.workouts) ? data.workouts.length : 0,
    foods: Array.isArray(data.foods) ? data.foods.length : 0,
    measurements: Array.isArray(data.measurements) ? data.measurements.length : 0,
    recoveries: Array.isArray(data.recoveries) ? data.recoveries.length : 0,
    routines: Array.isArray(data.routines) ? data.routines.length : 0,
    cardio: Array.isArray(data.cardio) ? data.cardio.length : 0
  });
  const stableJson = value => JSON.stringify(value);
  const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
  async function digest(value) {
    if (!globalThis.crypto || !crypto.subtle) throw new Error('Secure checksum generation is unavailable in this browser. Use the standard JSON backup instead.');
    return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(stableJson(value))));
  }
  async function buildPackage(payload) {
    const copy = JSON.parse(JSON.stringify(payload));
    copy.migration = {
      format: 'EXRTN_PWA_MIGRATION',
      formatVersion: 1,
      createdAt: new Date().toISOString(),
      sourceOrigin: location.origin,
      sourceBrand: 'OVERLOAD',
      targetBrand: 'EXRTN',
      recordCounts: countsFor(copy)
    };
    copy.migration.sha256 = await digest(copy);
    return copy;
  }
  async function verifyPackage(value) {
    if (!value || !value.migration || value.migration.format !== 'EXRTN_PWA_MIGRATION' || value.migration.formatVersion !== 1) {
      return { valid: false, error: 'This is not a recognised EXRTN migration package.' };
    }
    const expected = value.migration.sha256;
    if (typeof expected !== 'string' || !/^[a-f0-9]{64}$/i.test(expected)) return { valid: false, error: 'The migration package checksum is missing or invalid.' };
    const copy = JSON.parse(JSON.stringify(value));
    delete copy.migration.sha256;
    const actual = await digest(copy);
    if (actual !== expected.toLowerCase()) return { valid: false, error: 'The migration package checksum does not match. No data has been changed.' };
    const counts = countsFor(value);
    for (const key of Object.keys(counts)) {
      if (Number(value.migration.recordCounts?.[key]) !== counts[key]) return { valid: false, error: 'The migration package record counts do not match. No data has been changed.' };
    }
    return { valid: true, counts };
  }
  window.ExrtnMigration = Object.freeze({ buildPackage, verifyPackage, countsFor });
})();
