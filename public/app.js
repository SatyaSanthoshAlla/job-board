const jobList = document.getElementById("jobs");
const search = document.getElementById("search");
const savedList = document.getElementById("saved");
const savedHeading = document.getElementById("saved-heading");
const savedEmpty = document.getElementById("saved-empty");
const errorMessage = document.getElementById("error");

let savedIds = new Set();

/** Calls the API. Throws an Error with the server's message if it fails. */
async function api(path, options) {
  const res = await fetch(path, options);
  const body = res.status === 204 ? null : await res.json();
  if (!res.ok) throw new Error(body.error);
  return body;
}

/** Runs an action and shows its error, if any, on the page. */
async function attempt(action) {
  errorMessage.textContent = "";
  try {
    await action();
  } catch (err) {
    errorMessage.textContent = `That did not work: ${err.message}`;
  }
}

function jobItem(job, button) {
  const li = document.createElement("li");
  const text = document.createElement("span");
  text.textContent = `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month.`;
  li.append(text, button);
  return li;
}

function saveButton(job) {
  const button = document.createElement("button");
  button.dataset.jobId = job.id;
  button.dataset.jobTitle = job.title;
  button.addEventListener("click", () => attempt(() => saveJob(job.id)));
  updateSaveButton(button);
  return button;
}

function updateSaveButton(button) {
  const label = savedIds.has(button.dataset.jobId) ? "Saved" : "Save";
  button.textContent = label;
  button.disabled = label === "Saved";
  button.setAttribute("aria-label", `${label}: ${button.dataset.jobTitle}`);
}

function removeButton(job) {
  const button = document.createElement("button");
  button.textContent = "Remove";
  button.setAttribute("aria-label", `Remove: ${job.title}`);
  button.addEventListener("click", () => attempt(() => removeJob(job.id)));
  return button;
}

async function showJobs() {
  const query = search.value;
  const jobs = await api(`/api/jobs?q=${encodeURIComponent(query)}`);
  if (query !== search.value) return; // a newer search is already on its way
  jobList.replaceChildren(...jobs.map((job) => jobItem(job, saveButton(job))));
}

async function showSaved() {
  const jobs = await api("/api/saved");
  savedIds = new Set(jobs.map((job) => job.id));
  savedList.replaceChildren(...jobs.map((job) => jobItem(job, removeButton(job))));
  savedEmpty.hidden = jobs.length > 0;
  jobList.querySelectorAll("button").forEach(updateSaveButton);
}

async function saveJob(jobId) {
  await api("/api/saved", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jobId }),
  });
  await showSaved();
}

async function removeJob(jobId) {
  await api(`/api/saved/${encodeURIComponent(jobId)}`, { method: "DELETE" });
  await showSaved();
  savedHeading.focus(); // the button that had focus is gone
}

search.addEventListener("input", () => attempt(showJobs));
attempt(() => Promise.all([showJobs(), showSaved()]));
