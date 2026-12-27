import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { pickSavedJobs } from "../lib/saved.js";
import { createApp } from "../server.js";

let folder, savedFile, server, baseUrl;

async function start() {
  server = createApp({ savedFile });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
}

function stop() {
  server.closeAllConnections();
  return new Promise((resolve) => server.close(resolve));
}

// Every test gets its own server and its own empty saved file.
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "job-board-"));
  savedFile = join(folder, "saved.json");
  await start();
});

afterEach(async () => {
  await stop();
  await rm(folder, { recursive: true });
});

const post = (body) => fetch(`${baseUrl}/api/saved`, { method: "POST", body });
const save = (jobId) => post(JSON.stringify({ jobId }));
const remove = (jobId) => fetch(`${baseUrl}/api/saved/${jobId}`, { method: "DELETE" });

async function savedIds() {
  const res = await fetch(`${baseUrl}/api/saved`);
  assert.equal(res.status, 200);
  return (await res.json()).map((job) => job.id);
}

async function assertError(res, status, message) {
  assert.equal(res.status, status);
  assert.match((await res.json()).error, message);
}

test("the saved list starts empty", async () => {
  assert.deepEqual(await savedIds(), []);
});

test("saving a job returns it and adds its details to the list", async () => {
  const res = await save("j2");
  assert.equal(res.status, 201);
  const job = await res.json();
  assert.equal(job.id, "j2");
  assert.equal(job.title, "Frontend Developer Intern");
  assert.deepEqual(await (await fetch(`${baseUrl}/api/saved`)).json(), [job]);
});

test("saved jobs are listed in the order they were saved", async () => {
  await save("j5");
  await save("j1");
  assert.deepEqual(await savedIds(), ["j5", "j1"]);
});

test("saving the same job twice keeps one copy", async () => {
  assert.equal((await save("j1")).status, 201);
  assert.equal((await save("j1")).status, 200);
  assert.deepEqual(await savedIds(), ["j1"]);
});

test("saves sent at the same moment are all kept", async () => {
  const ids = ["j1", "j2", "j3", "j4", "j5", "j6"];
  await Promise.all([...ids, ...ids].map(save));
  assert.deepEqual((await savedIds()).sort(), ids);
});

test("an unknown job id gets a 404 and is not saved", async () => {
  await assertError(await save("nope"), 404, /No job with id "nope"/);
  assert.deepEqual(await savedIds(), []);
});

test("a missing or non-string jobId gets a 400", async () => {
  for (const body of ["{}", "null", '{"jobId":""}', '{"jobId":1}']) {
    await assertError(await post(body), 400, /jobId is required/);
  }
});

test("a body that is not JSON gets a 400", async () => {
  await assertError(await post("not json"), 400, /valid JSON/);
});

test("a body that is too large gets a 413", async () => {
  await assertError(await save("x".repeat(20_000)), 413, /too large/);
});

test("removing a job takes only that job off the list", async () => {
  await save("j1");
  await save("j2");
  assert.equal((await remove("j1")).status, 204);
  assert.deepEqual(await savedIds(), ["j2"]);
});

test("removing a job that is not saved changes nothing", async () => {
  await save("j1");
  assert.equal((await remove("j2")).status, 204);
  assert.deepEqual(await savedIds(), ["j1"]);
});

test("a badly encoded id in the URL gets a 400", async () => {
  await assertError(await remove("%E0%A4%A"), 400, /not valid/);
});

test("saved jobs are still there after the server restarts", async () => {
  await save("j3");
  await stop();
  await start();
  assert.deepEqual(await savedIds(), ["j3"]);
});

test("a damaged saved file gives a 500 and is not overwritten", async (t) => {
  t.mock.method(console, "error", () => {}); // the server logs this error on purpose
  await writeFile(savedFile, "{ broken");
  assert.equal((await save("j1")).status, 500);
  assert.equal(await readFile(savedFile, "utf8"), "{ broken");
});

test("pickSavedJobs skips ids that are no longer on the board", () => {
  const jobs = [{ id: "a" }, { id: "b" }];
  assert.deepEqual(pickSavedJobs(jobs, ["b", "gone", "a"]), [{ id: "b" }, { id: "a" }]);
});
