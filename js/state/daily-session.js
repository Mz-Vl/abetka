/**
 * «Заняття на 5 хвилин» in this browser (apart from the rest):
 * { track: { counters, last }, day: { date, steps, baseline, started } }.
 * track — the numbers of what was practised and the day each last grew (see data/daily-session.js);
 * day — today's session: made once a day, it keeps its steps and the numbers at its start, so a step is done when its
 * number grows by enough. A new day makes a new session.
 */
import { dailyPlan, practiceCounters, stepDone, trackPractice } from '../data/daily-session.js';

export const DailySession = (() => {
  const KEY = 'abetka-daily-v1';
  let data = {};
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && typeof saved === 'object') data = saved;
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } };
  const validDay = (d) => d && typeof d.date === 'string' && Array.isArray(d.steps) && d.baseline && typeof d.baseline === 'object';

  return {
    /**
     * Notes what was practised (from the snapshot) and returns today's session, making it the first time today:
     * { date, steps: [{ …step, done }], doneCount, started, finished, current — the first step not done (or null) }.
     */
    today(snapshot, today) {
      const counters = practiceCounters(snapshot);
      data.track = trackPractice(data.track, counters, today);
      if (!validDay(data.day) || data.day.date !== today) {
        data.day = { date: today, steps: dailyPlan(snapshot, data.track.last, today), baseline: counters, started: false };
      }
      save();
      const steps = data.day.steps.map((s) => ({ ...s, done: stepDone(s, data.day.baseline, counters) }));
      const doneCount = steps.filter((s) => s.done).length;
      return {
        date: today,
        steps,
        doneCount,
        started: Boolean(data.day.started),
        finished: steps.length > 0 && doneCount === steps.length,
        current: steps.find((s) => !s.done) || null,
      };
    },
    /** The child pressed «Почати»: from now on the exercises of the session show its bar. */
    start() {
      if (!data.day) return;
      data.day.started = true;
      save();
    },
    /** Out of the session for today (its bar is hidden; the plan stays). */
    stop() {
      if (!data.day) return;
      data.day.started = false;
      save();
    },
    reset() {
      data = {};
      save();
    },
  };
})();
