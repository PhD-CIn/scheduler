# Slice S2: Book a block from the suggestions

> Written by `prj-design` (or `prj-builder` from the plan). This is the worker's brief.
> Plan: `../plan.md` · Group: B · Depends on: S1

## Read first

1. `/home/apg-01/repo/scheduler/factory/skills/prj-shared/references/worker-contract.md`
2. `/home/apg-01/repo/scheduler/factory/skills/prj-shared/references/principles.md`
3. `../plan.md`: sections Design, Decisions D2 and D5–D7, AC-09 to AC-13

## Goal

The person picks a suggested block, confirms, and has a reservation identical to one made from the Agenda. If someone else took the block first, they are told, and see fresh suggestions without retyping anything.

## Owns

- `apps/web/src/useBooking.ts` (new)
- `apps/web/src/components/BookingFeedback.tsx` (new)
- `apps/web/src/pages/AgendaPage.tsx`: only replace the extracted code with calls to the two new files
- `apps/web/src/pages/RoomSuggestionsPage.tsx`, `RoomSuggestionsPage.module.css` (created by S1)
- In the task folder: `evidence/AC-09*` to `AC-13*`, `evidence/scripts/AC-09*` to `AC-13*`

## Must not touch

- `apps/web/src/suggestions.ts`, `agenda.ts`, `main.tsx`, `components/Layout.tsx`: owned by S1
- `apps/api/`, `apps/web/src/api/`, `pnpm-lock.yaml`, `package.json`: no change in this task

## Shapes to use

- Do the extraction first and prove AC-12 before touching the suggestions page.
- `useBooking(clearSelection)`: the mutation at `AgendaPage.tsx:89-97` with the same behavior: success clears the selection, a 409 clears it, any other error keeps it, and settling invalidates `reservationsKey`. `isConflict` moves here.
- `BookingFeedback`: takes the mutation and renders what `AgendaPage.tsx:120-125` renders, including `CONFLICT_MESSAGE`. It returns nothing when idle, so the Agenda's `.feedback:empty` rule keeps working.
- Suggestions page: the selection is `{ roomId, start }` or `null`. Clicking a block selects it, or clears it when already selected, and calls `book.reset()`. Below that room's blocks, show room, day and time, and a "Reservar" button that is disabled while pending.
- Show the confirmation only while the selected block is still in the derived list; it may disappear as time passes.
- A new search clears the selection and calls `book.reset()`.
- After a conflict, `useBooking`'s invalidation refreshes the blocks. Do not reset the form or the search.
- Send only `{ resourceId, start, end }` (R10).

## Tests first

Omitted: the project has no test setup and this slice adds no pure rule. The screen scripts below are the proof.

## Verification bar

Scenarios and pass conditions in full: plan, AC-09 to AC-13.

| AC | Command or steps | Pass when | Evidence file |
|---|---|---|---|
| AC-09 | Search, pick, confirm; open Minhas reservas | "Reserva confirmada" and the overlapping blocks gone; then the same room, day and time listed | `../evidence/AC-09-booked.png`, `../evidence/AC-09-my-reservations.png` |
| AC-10 | Another user books the picked block through the API; confirm | Conflict message, fields kept, block gone | `../evidence/AC-10-conflict.png` |
| AC-11 | `GET /api/me/reservations?scope=upcoming` in Swagger, as the user of AC-09 | The response shows no people field | `../evidence/AC-11-no-people.png` |
| AC-12 | Agenda: book a slot; then submit a slot just taken by another user | "Reserva confirmada"; then the conflict message | `../evidence/AC-12-agenda-booked.png`, `../evidence/AC-12-agenda-conflict.png` |
| AC-13 | Browser clock at yesterday 07:00; search yesterday, pick, confirm | "Reservations must start in the future" | `../evidence/AC-13-past-start.png` |

Also: `pnpm build` and `pnpm lint` pass, with their output in the report.

## Known premises and environment

- The conflict was reproduced on today's Agenda by opening a slot on screen, posting the same slot as another user, then submitting.
- The API answers a past start with 422 and an English message. The Agenda shows it as is, and R9 asks for the same notices, so do not translate it.
- `oxlint` warns when a component file also exports something else; that is why the hook and the component are separate files.
- Start the app with `evidence/scripts/start-scratch.sh`.
