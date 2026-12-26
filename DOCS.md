# DOCS.md: Frontend Documentation Standard (`masanta-ui`)

How to write and maintain `docs/` and `README.md` in this repository.

---

## 1. When to update docs

In the same change whenever you:

- add, rename or remove a page, a tab or a sheet
- change which endpoints a page calls, or a function in `src/api.ts`
- add a query key, something in `localStorage`, or a window event
- change the service worker, the offline queue or notifications
- add or change an environment variable

---

## 2. File naming and location

- One file per topic: `docs/<kebab-case-name>.md`.
- Overview, environment variables, pages, folder tree and the docs index: [README.md](./README.md).
- Colors, type and layout stay in `DESIGN.md`. Rules for changing the code stay in `AGENTS.md`. Docs explain how things work; they do not repeat either.

---

## 3. Structure of a topic

```markdown
# <Topic> (Frontend)

One or two sentences, and a link to the matching API doc.

## 1. Overview                      ASCII tree of the components
## 2. Pages & Entry Points          route, tab, or what opens it
## 3. State & Workflows             query keys, saved settings, numbered steps
## 4. API Endpoints Used            | Function in src/api.ts | Request |
## 5. Current Scope & Limitations   what is missing or surprising
## 6. Source Files Reference        links
```

Leave out a section that does not apply, and renumber.

---

## 4. Mandatory rules

1. **Ground truth only.** Check every route, component, key and endpoint in the code before writing it down. Never describe a plan as if it exists; say what is missing under Current Scope & Limitations.
2. **Relative links inside this repository**, never `file://` or a path on your computer. Link to the API and phone repositories by their GitHub address: they are separate repositories, so `../../masanta-api` breaks on GitHub.
3. **Keep the index in step.** A new file gets a line in the docs table in [README.md](./README.md) and a link to its API doc.
4. **Do not copy API rules.** Say what the page does with an answer; how the answer is worked out belongs to the API doc.
5. **Short and scannable.** Tables and lists before paragraphs.
6. **Nothing private.** No real amounts, emails, tokens or screenshots of someone's budget.

---

## 5. Checklist

- [ ] Every relative link opens an existing file.
- [ ] No `file://` and no absolute paths.
- [ ] Every page in `src/app/` is in the pages table of `README.md`.
- [ ] Every endpoint named exists in `src/api.ts`.
- [ ] `README.md` lists every file in `docs/`.
