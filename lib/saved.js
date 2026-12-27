// Saved jobs: a list of job ids kept in a JSON file.
import { readFile, rename, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export const DEFAULT_SAVED_FILE = fileURLToPath(new URL("../saved.json", import.meta.url));

/** The saved jobs in the order they were saved. Ids no longer on the board are skipped. */
export function pickSavedJobs(jobs, savedIds) {
  const jobsById = new Map(jobs.map((job) => [job.id, job]));
  return savedIds.map((id) => jobsById.get(id)).filter(Boolean);
}

export function createSavedStore(file = DEFAULT_SAVED_FILE) {
  // Changes run one at a time, so two quick saves cannot overwrite each other.
  let lastChange = Promise.resolve();

  async function list() {
    try {
      return JSON.parse(await readFile(file, "utf8"));
    } catch (err) {
      if (err.code === "ENOENT") return []; // nothing saved yet
      throw err;
    }
  }

  // Write a temporary file, then rename it, so a crash never leaves half a file.
  async function write(ids) {
    const temporary = `${file}.tmp`;
    await writeFile(temporary, JSON.stringify(ids, null, 2) + "\n");
    await rename(temporary, file);
  }

  /** Runs `change(ids)` and stores the result. Resolves to true if the list changed. */
  function update(change) {
    const result = lastChange.then(async () => {
      const before = await list();
      const after = change(before);
      if (after.length === before.length) return false;
      await write(after);
      return true;
    });
    lastChange = result.catch(() => {}); // one failure must not block later changes
    return result;
  }

  return {
    list,
    add: (id) => update((ids) => (ids.includes(id) ? ids : [...ids, id])),
    remove: (id) => update((ids) => ids.filter((savedId) => savedId !== id)),
  };
}
