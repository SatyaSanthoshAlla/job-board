// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { findJob, loadJobs, searchJobs } from "./lib/jobs.js";
import { createSavedStore, pickSavedJobs } from "./lib/saved.js";

const PORT = Number(process.env.PORT ?? 3000);
const MAX_BODY_BYTES = 10_000;
const SAVED_PATH = "/api/saved";

// An error that is the caller's fault, with a message that is safe to show them.
class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    // Keep reading an oversized body, without storing it, so the error can be sent.
    if (size <= MAX_BODY_BYTES) chunks.push(chunk);
  }
  if (size > MAX_BODY_BYTES) throw new RequestError(413, "The request body is too large");
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new RequestError(400, "The request body must be valid JSON");
  }
}

function decodeId(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    throw new RequestError(400, "The job id in the URL is not valid");
  }
}

async function saveJob(req, res, savedStore) {
  const jobId = (await readJson(req))?.jobId;
  if (typeof jobId !== "string" || jobId === "") {
    throw new RequestError(400, "jobId is required and must be a string");
  }
  const job = findJob(await loadJobs(), jobId);
  if (!job) throw new RequestError(404, `No job with id "${jobId}"`);
  const added = await savedStore.add(jobId);
  sendJson(res, added ? 201 : 200, job);
}

/** `savedFile` is where saved jobs are kept; tests pass a temporary one. */
export function createApp({ savedFile } = {}) {
  const savedStore = createSavedStore(savedFile);
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }
      if (req.method === "GET" && url.pathname === SAVED_PATH) {
        return sendJson(res, 200, pickSavedJobs(await loadJobs(), await savedStore.list()));
      }
      if (req.method === "POST" && url.pathname === SAVED_PATH) {
        return await saveJob(req, res, savedStore);
      }
      if (req.method === "DELETE" && url.pathname.startsWith(`${SAVED_PATH}/`)) {
        await savedStore.remove(decodeId(url.pathname.slice(SAVED_PATH.length + 1)));
        res.writeHead(204);
        return res.end();
      }
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }
      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      if (err instanceof RequestError) return sendJson(res, err.status, { error: err.message });
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}
