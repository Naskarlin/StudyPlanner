// Storage layer. This is the only file that knows about IndexedDB.
// To use a server or SQLite later, write another file with the same functions.

let connection;

function open() {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("study-planner", 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore("subjects", { keyPath: "id" });
      const tasks = db.createObjectStore("tasks", { keyPath: "id" });
      tasks.createIndex("bySubject", "subjectId");
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); connection = undefined; };
      resolve(db);
    };
    request.onerror = () => { connection = undefined; reject(request.error); };
  });
  return connection;
}

// Runs all changes in one transaction: either everything is saved or nothing.
async function write(work) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["subjects", "tasks"], "readwrite");
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    work(tx.objectStore("subjects"), tx.objectStore("tasks"));
  });
}

export async function loadAll() {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["subjects", "tasks"]);
    const subjects = tx.objectStore("subjects").getAll();
    const tasks = tx.objectStore("tasks").getAll();
    tx.oncomplete = () => resolve({ subjects: subjects.result, tasks: tasks.result });
    tx.onabort = () => reject(tx.error);
  });
}

export const saveTask = task => write((_, tasks) => tasks.put(task));
export const deleteTask = id => write((_, tasks) => tasks.delete(id));
export const saveSubject = subject => write(subjects => subjects.put(subject));

// Deletes a subject together with its tasks, found through the index.
export const deleteSubject = id => write((subjects, tasks) => {
  subjects.delete(id);
  tasks.index("bySubject").openCursor(IDBKeyRange.only(id)).onsuccess = event => {
    const cursor = event.target.result;
    if (cursor) { cursor.delete(); cursor.continue(); }
  };
});

// Adds records back, used by Undo.
export const addAll = data => write((subjects, tasks) => {
  data.subjects.forEach(item => subjects.put(item));
  data.tasks.forEach(item => tasks.put(item));
});

// Replaces the whole database, used when restoring a backup.
export const replaceAll = data => write((subjects, tasks) => {
  subjects.clear();
  tasks.clear();
  data.subjects.forEach(item => subjects.put(item));
  data.tasks.forEach(item => tasks.put(item));
});
