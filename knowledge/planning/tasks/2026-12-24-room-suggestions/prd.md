# PRD: Room suggestions by group size and duration

> Written by `prj-spec-refine` after the user confirms the final summary. Business only: what and why, never how.
> Status: `confirmed` · Date: 2026-12-24 · Task: `knowledge/planning/tasks/2026-12-24-room-suggestions/`

## Summary

Someone who needs a room gives the number of people, the duration and the day, sees the free blocks of the rooms that fit the group, and books one right there. Today they have to open the agenda of each room until they find one that is free and the right size.

**Success measure:** the person finds and books a suitable room with a single search, without opening the Agenda.

## Main flow

1. The person enters the number of people, the duration and the day (prefilled with today).
2. The system selects the rooms that fit the group.
3. The system shows the possible blocks, grouped by room.
4. The person picks a block and confirms.
5. The reservation is created in their name, identical to one made from the Agenda.

## Actors and permissions

| Actor | Can | Cannot |
|---|---|---|
| Any user selected in the system | Search, and book for themselves | Book on behalf of someone else |

## Business rules

| ID | Rule | When violated |
|---|---|---|
| R1 | A search requires the number of people, the duration and a single day | A notice says what is missing; the search does not run |
| R2 | The number of people is a whole number, at least 1 | A notice is shown; the search does not run |
| R3 | The duration is from 30 minutes to 4 hours, in 30-minute steps | A notice states the limit; the search does not run |
| R4 | Only rooms with capacity equal to or greater than the number of people are suggested | If no room fits the group, a message gives the capacity of the largest room |
| R5 | A room with no registered capacity is not suggested | It does not appear; it can still be booked from the Agenda |
| R6 | Rooms are listed from smallest to largest capacity; oversized rooms are not excluded | Not applicable |
| R7 | Every possible start is suggested, at 30-minute steps, even when blocks overlap each other, in time order | Not applicable |
| R8 | A block is suggested only if all of it is free, in the future and between 08:00 and 20:00 | If rooms fit the group but there is no such block, a message suggests another day or a shorter duration |
| R9 | A reservation made from a suggestion follows the same rules as today's reservations | The same notices as today |
| R10 | The number of people is used only for the search and is not kept in the reservation | Not applicable |

Example for R7: for 2 hours in a room free from 08:00 to 12:00, the suggestions are 08:00–10:00, 08:30–10:30, 09:00–11:00, 09:30–11:30 and 10:00–12:00.

## Exceptions and edge cases

- Someone else books the block before the person confirms: the reservation is not made, the person sees "Este horário acabou de ser reservado por outra pessoa.", and the suggestions are refreshed, keeping what they entered.
- A past day, or today with no time left: no block is in the future, so the R8 message applies.

## Scope

**In**

- Search by number of people, duration and day
- Suggested blocks grouped by room
- Booking directly from a suggested block

**Out (explicitly)**

| Item | Note |
|---|---|
| Equipment | The request is for rooms only |
| Date ranges, or searching other days automatically | The person changes the day and searches again |
| Recording the number of people in the reservation | Used only for the search (R10) |
| Changes to the Agenda | It stays as it is |

## Existing rules checked

| Existing rule | KB source | Effect |
|---|---|---|
| Reservations align to 30 minutes, last at most 4 hours, stay within 08:00–20:00 of one day (America/Sao_Paulo) and start in the future | `knowledge/architecture/exports.md § Reservation rules` | keeps |
| No two confirmed reservations of the same resource overlap | `knowledge/architecture/exports.md § Reservation rules` | keeps |
| A room's capacity is optional | `knowledge/architecture/data.md § Resource` | keeps; reason for R5 |
| The web app books only from the Agenda | `knowledge/architecture/exports.md § Booking flow` | changes: there is now a second way to book |

## Critical points and resolutions

| Point | Resolution | Alternatives discarded |
|---|---|---|
| Search period | One day chosen by the person | A date range; the next days with no date given |
| What "fits" means | Enough capacity is sufficient | Excluding oversized rooms |
| After the suggestion | Book directly from the block | Suggestions for information only |
| What a possible block is | Every possible start | Only back-to-back blocks |
| Nothing meets the request | Two distinct messages (R4, R8) | Searching other days automatically |

## Unconfirmed assumptions

None.

## Parked technical items

None.

## Not applicable

- States and transitions: the feature adds none; reservations keep their current states.
- Notifications: none were requested.
- External constraints: none were raised.
