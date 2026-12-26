// Rules of the planner. No screen and no database here, so it can be tested alone.

export const TYPES = ["Lab", "Homework", "Exam", "Project", "Reading"];
export const COLOURS = {
  Blue: "#2f6fed", Red: "#d92d3a", Green: "#188a4a",
  Orange: "#c96a00", Purple: "#8a3fd1", Teal: "#0b8494"
};

const DAY = 86400000;
const pad = n => String(n).padStart(2, "0");

// Dates are kept as local "YYYY-MM-DD" text, so time zones cannot move a deadline.
export const toISO = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const dayNumber = iso => Date.parse(iso + "T00:00:00Z") / DAY;
export const daysUntil = (due, today) => dayNumber(due) - dayNumber(today);
export const addDays = (iso, n) => new Date((dayNumber(iso) + n) * DAY).toISOString().slice(0, 10);

export function dueText(due, today) {
  const days = daysUntil(due, today);
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  if (days === -1) return "1 day late";
  return days < 0 ? `${-days} days late` : `Due in ${days} days`;
}

export function filterTasks(tasks, { text = "", subjectId = "", day = "", showDone = false }) {
  const words = text.trim().toLowerCase();
  return tasks.filter(task =>
    (showDone || !task.done) &&
    (!subjectId || task.subjectId === subjectId) &&
    (!day || task.due === day) &&
    (!words || `${task.title} ${task.notes}`.toLowerCase().includes(words)));
}

const order = (a, b) =>
  (a.due || "9999").localeCompare(b.due || "9999") || b.priority - a.priority || a.title.localeCompare(b.title);

export function groupTasks(tasks, today) {
  const groups = { "Late": [], "Today": [], "Next 6 days": [], "Later": [], "No deadline": [], "Finished": [] };
  for (const task of [...tasks].sort(order)) {
    const days = task.due ? daysUntil(task.due, today) : null;
    const name = task.done ? "Finished" : days === null ? "No deadline" : days < 0 ? "Late"
      : days === 0 ? "Today" : days <= 6 ? "Next 6 days" : "Later";
    groups[name].push(task);
  }
  return Object.entries(groups).filter(([, list]) => list.length);
}

export function subjectProgress(tasks, subjectId) {
  const own = tasks.filter(task => task.subjectId === subjectId);
  const done = own.filter(task => task.done).length;
  return { done, total: own.length, percent: own.length ? Math.round(done / own.length * 100) : 0 };
}

// Turns the text box into steps and keeps the ticks of steps that did not change.
export function parseSteps(text, old = []) {
  const left = [...old];
  return text.split("\n").map(line => line.trim()).filter(Boolean).map(line => {
    const i = left.findIndex(step => step.text === line);
    return i < 0 ? { text: line, done: false } : left.splice(i, 1)[0];
  });
}

// Checks a backup before it replaces the data. Throws an Error with a clear message.
export function readBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error("This is not a planner backup."); }
  if (data?.app !== "study-planner" || !Array.isArray(data.subjects) || !Array.isArray(data.tasks))
    throw new Error("This is not a planner backup.");
  const isText = value => typeof value === "string";
  const isId = value => isText(value) && value !== "";
  const isDate = value => value === "" ||
    (isText(value) && /^\d{4}-\d\d-\d\d$/.test(value) && !isNaN(dayNumber(value)) && addDays(value, 0) === value);
  const ids = new Set(data.subjects.map(subject => subject?.id));
  const subjectsOk = data.subjects.every(s => s && isId(s.id) && isText(s.name) && Object.values(COLOURS).includes(s.colour));
  const tasksOk = data.tasks.every(t => t && isId(t.id) && isText(t.title) && isText(t.notes) &&
    (t.subjectId === "" || ids.has(t.subjectId)) && TYPES.includes(t.type) && isDate(t.due) &&
    [1, 2, 3].includes(t.priority) && typeof t.done === "boolean" &&
    Array.isArray(t.steps) && t.steps.every(s => s && isText(s.text) && typeof s.done === "boolean"));
  if (!subjectsOk || !tasksOk) throw new Error("The backup is damaged, so nothing was changed.");
  return { subjects: data.subjects, tasks: data.tasks };
}

export const makeBackup = ({ subjects, tasks }) =>
  JSON.stringify({ app: "study-planner", version: 1, subjects, tasks }, null, 2);

export function sampleData(today) {
  const subjects = [
    { id: "s1", name: "Mobile databases", colour: COLOURS.Blue },
    { id: "s2", name: "Programming", colour: COLOURS.Orange },
    { id: "s3", name: "English", colour: COLOURS.Green }
  ];
  const task = (id, title, subjectId, type, days, more = {}) => ({
    id, title, subjectId, type, due: days === null ? "" : addDays(today, days),
    priority: 2, notes: "", steps: [], done: false, ...more
  });
  return { subjects, tasks: [
    task("t1", "Essay draft", "s3", "Homework", -1),
    task("t2", "Lab 3: mobile application", "s1", "Lab", 0, { priority: 3, notes: "Send the report as a PDF.",
      steps: [{ text: "Choose the idea", done: true }, { text: "Write the app", done: true }, { text: "Write the report", done: false }] }),
    task("t3", "Sorting exercises", "s2", "Homework", 2),
    task("t4", "Vocabulary test", "s3", "Exam", 4, { priority: 3 }),
    task("t5", "Team project plan", "s2", "Project", 12),
    task("t6", "Read about CouchDB", "s1", "Reading", null, { priority: 1 }),
    task("t7", "Lab 2: IndexedDB", "s1", "Lab", -3, { done: true })
  ] };
}
