import test from "node:test";
import assert from "node:assert/strict";
import * as logic from "./logic.js";

const today = "2026-12-26";
const data = logic.sampleData(today);

test("counts days across a new year and a clock change", () => {
  assert.equal(logic.daysUntil("2027-01-02", today), 7);
  assert.equal(logic.daysUntil("2027-03-29", "2027-03-27"), 2);
  assert.equal(logic.addDays("2028-02-28", 1), "2028-02-29");
});
test("describes a deadline", () => {
  assert.equal(logic.dueText(today, today), "Due today");
  assert.equal(logic.dueText("2026-12-25", today), "1 day late");
  assert.equal(logic.dueText("2026-12-29", today), "Due in 3 days");
});
test("groups tasks by urgency", () => {
  const names = logic.groupTasks(data.tasks, today).map(([name, list]) => [name, list.length]);
  assert.deepEqual(names, [["Late", 1], ["Today", 1], ["Next 6 days", 2], ["Later", 1], ["No deadline", 1], ["Finished", 1]]);
});
test("filters by text, subject and status", () => {
  assert.equal(logic.filterTasks(data.tasks, { text: "LAB" }).length, 1);
  assert.equal(logic.filterTasks(data.tasks, { text: "lab", showDone: true }).length, 2);
  assert.equal(logic.filterTasks(data.tasks, { subjectId: "s3" }).length, 2);
});
test("calculates progress, also for an empty subject", () => {
  assert.deepEqual(logic.subjectProgress(data.tasks, "s1"), { done: 1, total: 3, percent: 33 });
  assert.equal(logic.subjectProgress(data.tasks, "none").percent, 0);
});
test("keeps ticks when steps are edited", () => {
  assert.deepEqual(logic.parseSteps("a\n\n c ", [{ text: "a", done: true }, { text: "b", done: true }]),
    [{ text: "a", done: true }, { text: "c", done: false }]);
});
test("restores a correct backup and rejects bad ones", () => {
  assert.deepEqual(logic.readBackup(logic.makeBackup(data)), data);
  assert.throws(() => logic.readBackup("hello"), /not a planner backup/);
  const bad = structuredClone(data); bad.tasks[0].due = "2026-02-31";
  assert.throws(() => logic.readBackup(logic.makeBackup(bad)), /damaged/);
});
