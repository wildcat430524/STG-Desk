'use strict';
// Adapted from HKUDS/DeepTutor v1.8.0, deeptutor/services/practice/scheduler.py
// https://github.com/HKUDS/DeepTutor/blob/v1.8.0/deeptutor/services/practice/scheduler.py
// Apache-2.0 (see licenses/DeepTutor-1.8.0-LICENSE).
// STG Desk changes: JavaScript, milliseconds, local state names, assisted
// attempts follow the hard interval without counting as independent recall.
const DAY = 86_400_000;
function schedule(state, rating, now) {
  let {interval = 1, ease = 2.5, streak = 0, lapses = 0, count = 0} = state;
  if (rating === 'again') {
    interval = 10 / 1440;
    streak = 0;
    lapses++;
    ease = Math.max(1.3, ease - 0.2);
  } else if (rating === 'hard' || rating === 'assisted') {
    interval = Math.max(1, interval * 1.2);
    ease = Math.max(1.3, ease - 0.15);
    streak = 0;
  } else if (rating === 'good' || rating === 'easy') {
    interval = interval <= 1 || !count ? 3 : interval * ease;
    if (rating === 'easy') {
      interval *= 1.3;
      ease = Math.min(3, ease + 0.15);
    }
    streak++;
  } else throw new Error('Invalid review rating');
  interval = Math.min(365, Number(interval.toFixed(3)));
  return {interval, ease, streak, lapses, count: count + 1, due: now + Math.round(interval * DAY)};
}
module.exports = {schedule};
