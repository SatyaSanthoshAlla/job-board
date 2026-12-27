# Job board starter

A small job board for an insiderOne work sample. It is made up: the jobs and
companies are not real.

## Run it

You need Node 20 or newer. There are no packages to install.

```
npm start      # then open http://localhost:3000
npm test       # runs the tests in test/
```

## What is here

- `server.js`: the web server. `GET /api/jobs?q=` lists jobs, `GET /` serves the page.
- `lib/jobs.js`: reading and searching the jobs. Pure functions.
- `lib/saved.js`: the saved list, kept in `saved.json` (created on the first save).
- `jobs.json`: the jobs.
- `public/`: the page and its script.
- `test/`: tests, using Node's built-in test runner.

## Your task

See the work sample brief on insiderOne: add saved jobs (save, list, remove),
with tests, and add a short section to this README about what you built.

## Saved jobs: what was built

- Each job has a **Save** button. It changes to "Saved" once the job is saved.
- A **Saved jobs** list on the same page shows them, each with a **Remove** button.
- Saved jobs are kept in `saved.json` on the server, so they survive a page
  reload and a server restart. Delete that file to start again.

| Request | What it does |
| --- | --- |
| `GET /api/saved` | Lists the saved jobs, in the order they were saved. |
| `POST /api/saved` with `{ "jobId": "j1" }` | Saves a job: 201 if it is new, 200 if it was already saved. An unknown id gets a 404, a bad request a 400 (or 413 if it is too large), each with an `error` message. |
| `DELETE /api/saved/:jobId` | Removes a job: 204, also if it was not saved. |

### Run it and the tests

`npm start`, then open http://localhost:3000. `npm test` runs all the tests.
In VS Code, open this folder and press F5 to start the app.
`test/saved.test.js` starts a real server on a free port for each test, with a
temporary saved file, so the tests never touch your own `saved.json`. The tests
cover the API. The page's buttons were checked in a browser, not by `npm test`.

### One decision, and why

`saved.json` holds only job ids, not copies of the jobs. The details are looked
up in `jobs.json` each time the list is read. If a stipend or title changes, the
saved list shows the new one, and there is no second copy to keep in step. The
cost is that a job taken off the board also disappears from the saved list.

### What I would do next

- Give each student their own list. At the moment everyone who uses the server
  shares one list, because the app has no sign-in.
- Add automated browser tests for the Save and Remove buttons.

### Tools used
I used Visual Studio Code to work on this project. The technologies and tools used include JavaScript, Node.js, HTML and CSS. I reviewed the implementation and tested the application locally.
