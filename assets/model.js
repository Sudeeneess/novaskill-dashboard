/* Business rules: source facts and planning assumptions are kept separate. */
(function (root) {
  "use strict";
  const SOURCE = Object.freeze({
    months: Object.freeze({
      june: Object.freeze({label: "Июнь", warm: 92, hot: 9}),
      july: Object.freeze({label: "Июль", warm: 127, hot: 14}),
      august: Object.freeze({label: "Август", warm: 176, hot: 18})
    }),
    funnel: Object.freeze({
      warm: Object.freeze({dialog: 64, order: 18, paid: 7}),
      hot: Object.freeze({dialog: 82, order: 61, paid: 43})
    }),
    baselineHours: 48, hoursPerShift: 7, daysPerWeek: 7,
    launchContacts: 420, maxContacts: 690
  });
  const ASSUMPTIONS = Object.freeze({reserveRate: .2, peakReferenceContacts: SOURCE.months.august.warm});
  function requiredHours(scenario) {
    switch (scenario) {
      case "base": return SOURCE.baselineHours;
      case "launch": return SOURCE.baselineHours * SOURCE.launchContacts / ASSUMPTIONS.peakReferenceContacts;
      case "peak": return SOURCE.baselineHours * SOURCE.maxContacts / ASSUMPTIONS.peakReferenceContacts;
      default: throw new RangeError("Неизвестный сценарий");
    }
  }
  function calculate({managers, schedule, scenario}) {
    if (!Number.isInteger(managers) || managers < 1 || managers > 30) throw new RangeError("Менеджеры: целое число от 1 до 30");
    if (schedule !== 5 && schedule !== 6) throw new RangeError("График: 5 или 6 смен");
    const required = requiredHours(scenario);
    const capacity = managers * SOURCE.hoursPerShift;
    const difference = capacity - required;
    const weeklyShifts = managers * SOURCE.daysPerWeek;
    const baseStaff = Math.ceil(weeklyShifts / schedule);
    const extraStaff = Math.ceil(baseStaff * ASSUMPTIONS.reserveRate);
    return Object.freeze({
      required, capacity, difference, perPerson: required / managers,
      coverage: capacity / required * 100,
      minimum: Math.ceil(required / SOURCE.hoursPerShift),
      status: difference < 0 ? "deficit" : difference < SOURCE.hoursPerShift ? "balance" : "reserve",
      weeklyShifts, baseStaff, extraStaff, reserveStaff: baseStaff + extraStaff,
      availableShifts: baseStaff * schedule
    });
  }
  function growth(month, leadType) {
    if (!(month in SOURCE.months) || !["warm","hot"].includes(leadType)) throw new RangeError("Неизвестный период или тип лида");
    return (SOURCE.months[month][leadType] / SOURCE.months.june[leadType] - 1) * 100;
  }
  const api = Object.freeze({SOURCE, ASSUMPTIONS, requiredHours, calculate, growth});
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NovaModel = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
