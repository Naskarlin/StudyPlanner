// Screen layer: draws the data and reacts to the user.
import * as db from "./db.js";
import * as logic from "./logic.js";

const $ = id => document.getElementById(id);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const today = () => logic.toISO(new Date());

const state = { subjects: [], tasks: [], day: "", open: new Set(), editing: null };

// Creates an element. Text is always added as text, never as HTML.
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name === "colour") node.style.setProperty("--c", value);
    else if (name in node) node[name] = value;
    else node.setAttribute(name, value);
  }
  node.append(...children.filter(child => child !== null));
  return node;
}

const subjectOf = task => state.subjects.find(subject => subject.id === task.subjectId);
const colourOf = task => subjectOf(task)?.colour ?? "#6b7690";
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const showDate = (iso, options) => new Date(iso + "T00:00:00").toLocaleDateString("en-GB", options);

// ---------- Drawing ----------

function draw() {
  const now = today();
  drawHeader(now);
  drawFilter();
  drawTasks(now);
  drawSubjects();
}

function drawHeader(now) {
  const open = state.tasks.filter(task => !task.done);
  const week = open.filter(task => task.due && logic.daysUntil(task.due, now) >= 0 && logic.daysUntil(task.due, now) <= 6);
  const late = open.filter(task => task.due && task.due < now);
  $("summary").textContent = `${plural(week.length, "task")} due in the next 7 days` + (late.length ? `, ${late.length} late` : "");
  $("week").replaceChildren(...Array.from({ length: 7 }, (_, i) => {
    const day = logic.addDays(now, i);
    const due = open.filter(task => task.due === day);
    return el("button", {
      type: "button", "aria-pressed": state.day === day,
      "aria-label": `${showDate(day, { weekday: "long", day: "numeric", month: "long" })}, ${plural(due.length, "task")}`,
      onclick: () => { state.day = state.day === day ? "" : day; showView("tasks"); draw(); $("week").children[i].focus(); }
    }, i ? showDate(day, { weekday: "short" }) : "Today", el("b", {}, String(Number(day.slice(8)))),
    el("span", { className: "marks" }, ...due.slice(0, 3).map(task => {
      const mark = el("i"); mark.style.background = colourOf(task); return mark;
    })));
  }));
}

function drawFilter() {
  const chosen = $("subject-filter").value;
  $("subject-filter").replaceChildren(new Option("All subjects", ""), ...state.subjects.map(s => new Option(s.name, s.id)));
  $("subject-filter").value = state.subjects.some(s => s.id === chosen) ? chosen : "";
}

function drawTasks(now) {
  const list = $("task-list");
  $("filters").hidden = !state.tasks.length;
  if (!state.tasks.length && !state.subjects.length) {
    list.replaceChildren(el("div", { className: "empty" }, el("h2", {}, "Plan your first deadline"),
      el("p", {}, "Add a task, or look around with sample data first."),
      el("div", { className: "buttons" },
        el("button", { className: "primary", onclick: () => editTask() }, "Add task"),
        el("button", { onclick: () => change(() => db.addAll(logic.sampleData(now))) }, "Load sample data"))));
    return;
  }
  const found = logic.filterTasks(state.tasks, {
    text: $("search").value, subjectId: $("subject-filter").value, day: state.day, showDone: $("show-done").checked
  });
  const parts = logic.groupTasks(found, now).flatMap(([name, tasks]) => [
    el("h2", { className: "group" + (name === "Late" ? " late" : "") }, `${name} (${tasks.length})`),
    ...tasks.map(task => taskCard(task, now))
  ]);
  if (state.day) parts.unshift(el("div", { className: "row", style: "margin:12px 0 0" },
    el("strong", {}, "Only " + showDate(state.day, { weekday: "long", day: "numeric", month: "long" })),
    el("button", { onclick: () => { state.day = ""; draw(); } }, "Show all days")));
  if (!found.length) parts.push(el("div", { className: "empty" }, state.tasks.length ? "No tasks to show here." : "No tasks yet. Add your first one."));
  list.replaceChildren(...parts);
}

function taskCard(task, now) {
  const stepsDone = task.steps.filter(step => step.done).length;
  const late = !task.done && task.due && task.due < now;
  const meta = el("p", { className: "meta" }, [subjectOf(task)?.name, task.type].filter(Boolean).join(", "));
  if (task.due) meta.append(" · ", el("span", { className: late ? "late" : "" },
    (task.done ? "" : logic.dueText(task.due, now) + ", ") + showDate(task.due, { day: "numeric", month: "short" })));
  if (task.priority === 3 && !task.done) meta.append(" · ", el("span", { className: "high" }, "High priority"));

  const more = task.steps.length || task.notes ? el("details", {
    open: state.open.has(task.id),
    ontoggle: event => event.target.open ? state.open.add(task.id) : state.open.delete(task.id)
  }, el("summary", {}, task.steps.length ? `${stepsDone} of ${plural(task.steps.length, "step")} done` : "Notes"),
  ...task.steps.map((step, i) => el("label", { className: "check" }, el("input", {
    type: "checkbox", checked: step.done, id: `step-${task.id}-${i}`,
    onchange: event => change(() => db.saveTask({ ...task,
      steps: task.steps.map((s, n) => n === i ? { ...s, done: event.target.checked } : s) }))
  }), step.text)),
  task.notes ? el("p", { className: "notes" }, task.notes) : null) : null;

  return el("article", { className: "card task" + (task.done ? " done" : ""), colour: colourOf(task) },
    el("label", { className: "tick" }, el("input", {
      type: "checkbox", checked: task.done, id: `done-${task.id}`, "aria-label": `Finished: ${task.title}`,
      onchange: event => change(() => db.saveTask({ ...task, done: event.target.checked }),
        event.target.checked ? "Task finished" : "Task reopened", () => db.saveTask(task))
    })),
    el("div", {}, el("h3", {}, task.title), meta),
    el("button", { "aria-label": `Edit ${task.title}`, onclick: () => editTask(task) }, "Edit"), more);
}

function drawSubjects() {
  $("subject-list").replaceChildren(...(state.subjects.length ? state.subjects.map(subject => {
    const progress = logic.subjectProgress(state.tasks, subject.id);
    const bar = el("span"); bar.style.width = progress.percent + "%";
    return el("article", { className: "card", colour: subject.colour },
      el("div", { className: "row", style: "margin:0" },
        el("div", {}, el("strong", {}, el("span", { className: "dot" }), subject.name),
          el("p", { className: "meta" }, progress.total ? `${progress.done} of ${plural(progress.total, "task")} finished, ${progress.percent}%` : "No tasks yet")),
        el("button", { "aria-label": `Edit ${subject.name}`, onclick: () => editSubject(subject) }, "Edit")),
      el("div", { className: "bar" }, bar));
  }) : [el("div", { className: "empty" }, "No subjects yet. Add one to group your tasks.")]));
}

function showView(name) {
  for (const view of ["tasks", "subjects", "backup"]) $("view-" + view).hidden = view !== name;
  document.querySelectorAll("nav [data-view]").forEach(button =>
    button.dataset.view === name ? button.setAttribute("aria-current", "page") : button.removeAttribute("aria-current"));
}

// ---------- Saving ----------

function showProblem(error) {
  console.error(error);
  $("problem").textContent = error?.name === "QuotaExceededError"
    ? "There is no space left, so the last change was not saved."
    : "The browser could not open or save the data. Private browsing or blocked storage can cause this.";
  $("problem").hidden = false;
  (document.querySelector("dialog[open]") ?? document.querySelector("main")).prepend($("problem"));
}

async function reload() {
  const data = await db.loadAll();
  state.subjects = data.subjects.sort((a, b) => a.name.localeCompare(b.name));
  state.tasks = data.tasks;
  const focused = document.activeElement?.id;
  draw();
  if (focused) $(focused)?.focus();
}

// Every change goes through here: save, read again, draw, offer Undo.
async function change(action, message, undo) {
  try {
    await action();
    $("problem").hidden = true;
    await reload();
    if (message) toast(message, undo);
    return true;
  } catch (error) {
    showProblem(error);
    draw();
    return false;
  }
}

let toastTimer;
function toast(message, undo) {
  clearTimeout(toastTimer);
  $("toast-text").textContent = message;
  $("undo").hidden = !undo;
  $("undo").onclick = () => { $("toast").hidden = true; change(undo); };
  $("toast").hidden = false;
  toastTimer = setTimeout(() => $("toast").hidden = true, 7000);
}

// ---------- Task form ----------

function editTask(task) {
  state.editing = task ?? null;
  $("task-heading").textContent = task ? "Edit task" : "New task";
  $("task-subject").replaceChildren(new Option("No subject", ""), ...state.subjects.map(s => new Option(s.name, s.id)));
  $("task-title").value = task?.title ?? "";
  $("task-subject").value = task?.subjectId ?? $("subject-filter").value;
  $("task-type").value = task?.type ?? logic.TYPES[0];
  $("task-due").value = task?.due ?? state.day;
  $("task-priority").value = task?.priority ?? 2;
  $("task-steps").value = task?.steps.map(step => step.text).join("\n") ?? "";
  $("task-notes").value = task?.notes ?? "";
  $("delete-task").hidden = !task;
  $("task-dialog").showModal();
}

$("task-form").onsubmit = async event => {
  event.preventDefault();
  const title = $("task-title").value.trim();
  if (!title) { $("task-title").value = ""; $("task-title").reportValidity(); return; }
  const old = state.editing;
  const saved = await change(() => db.saveTask({
    id: old?.id ?? newId(), title, subjectId: $("task-subject").value, type: $("task-type").value,
    due: $("task-due").value, priority: Number($("task-priority").value), notes: $("task-notes").value.trim(),
    steps: logic.parseSteps($("task-steps").value, old?.steps), done: old?.done ?? false
  }), "Task saved");
  if (!saved) return; // keep the form open, so nothing typed is lost
  $("task-dialog").close();
  showView("tasks");
};

$("delete-task").onclick = async () => {
  const task = state.editing;
  $("task-dialog").close();
  await change(() => db.deleteTask(task.id), "Task deleted", () => db.saveTask(task));
};

// ---------- Subject form ----------

function editSubject(subject) {
  state.editing = subject ?? null;
  const count = subject ? state.tasks.filter(task => task.subjectId === subject.id).length : 0;
  $("subject-heading").textContent = subject ? "Edit subject" : "New subject";
  $("subject-name").value = subject?.name ?? "";
  const colour = subject?.colour ?? Object.values(logic.COLOURS)[state.subjects.length % 6];
  document.querySelectorAll("#colours input").forEach(input => input.checked = input.value === colour);
  $("subject-warning").textContent = count ? `Deleting this subject also deletes its ${plural(count, "task")}.` : "";
  $("delete-subject").hidden = !subject;
  $("subject-dialog").showModal();
}

$("subject-form").onsubmit = async event => {
  event.preventDefault();
  const name = $("subject-name").value.trim();
  if (!name) { $("subject-name").value = ""; $("subject-name").reportValidity(); return; }
  const saved = await change(() => db.saveSubject({ id: state.editing?.id ?? newId(), name,
    colour: document.querySelector("#colours input:checked").value }), "Subject saved");
  if (saved) $("subject-dialog").close();
};

$("delete-subject").onclick = async () => {
  const subject = state.editing;
  const tasks = state.tasks.filter(task => task.subjectId === subject.id);
  $("subject-dialog").close();
  await change(() => db.deleteSubject(subject.id), "Subject deleted", () => db.addAll({ subjects: [subject], tasks }));
};

// ---------- Backup ----------

$("download").onclick = () => {
  const url = URL.createObjectURL(new Blob([logic.makeBackup(state)], { type: "application/json" }));
  el("a", { href: url, download: `study-planner-${today()}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText(logic.makeBackup(state)); toast("Backup copied"); }
  catch { toast("The browser did not allow copying"); }
};

async function restore(text) {
  let data;
  try { data = logic.readBackup(text); } catch (error) { toast(error.message); return; }
  const before = { subjects: state.subjects, tasks: state.tasks };
  if (await change(() => db.replaceAll(data), "Backup restored", () => db.replaceAll(before))) {
    $("restore-text").value = "";
    state.day = "";
    draw();
    showView("tasks");
  }
}
$("restore").onclick = () => restore($("restore-text").value);
$("restore-file").onchange = async event => {
  const file = event.target.files[0];
  if (file) await restore(await file.text());
  event.target.value = "";
};

// ---------- Start ----------

$("task-type").replaceChildren(...logic.TYPES.map(type => new Option(type, type)));
$("colours").replaceChildren(...Object.entries(logic.COLOURS).map(([name, value]) =>
  el("label", { colour: value }, el("input", { type: "radio", name: "colour", value, "aria-label": name }), el("span"))));
document.querySelectorAll("nav [data-view]").forEach(button => button.onclick = () => { showView(button.dataset.view); scrollTo(0, 0); });
document.querySelectorAll("[data-close]").forEach(button => button.onclick = () => button.closest("dialog").close());
$("add-task").onclick = () => editTask();
$("add-subject").onclick = () => editSubject();
for (const id of ["search", "subject-filter", "show-done"]) $(id).addEventListener("input", () => drawTasks(today()));

// Read again when the user returns: the day or the data may have changed.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && !document.querySelector("dialog[open]")) reload().catch(showProblem);
});

// Inside a frame downloads and offline mode are not available.
const framed = window.self !== window.top;
$("download").hidden = framed;
if (!framed && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(console.warn);

reload().catch(showProblem);
