/** @param {string} date @param {string} time @param {string} group */
export function trainingId(date, time, group) {
  return `${date}T${time}-${group}`;
}

/** @param {string} id */
export function readTrainingId(id) {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})-(kids|all)$/.exec(id);
  if (!match) return { id, date: null, time: null, group: null };
  const [, date, time, group] = match;
  return { id, date, time, group };
}
