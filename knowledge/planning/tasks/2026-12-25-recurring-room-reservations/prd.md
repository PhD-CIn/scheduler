# PRD: Recurring room reservations

> Written by `prj-spec-refine` after the user confirms the final summary. Business only: what and why, never how.
> Status: `confirmed` · Date: 2026-12-25 · Task: `knowledge/planning/tasks/2026-12-25-recurring-room-reservations/`

## Summary

Someone with a weekly or monthly meeting sets up a room reservation once, resolves the conflicts in a review, and books every date together. Today they have to repeat the reservation date by date and discover the conflicts one at a time.

**Success measure:** the person books the whole series, with its conflicts resolved, in a single setup.

## Main flow

1. The person chooses the room, the time and the duration.
2. They enter the recurrence pattern, the start date and the end of the series.
3. The system generates the dates and checks each one for conflicts.
4. The review shows every date. Dates with a conflict come with suggested blocks on the same day.
5. The person picks a block or skips each date with a conflict. They may also skip free dates.
6. The review shows how many dates will be booked, and the person confirms.
7. All the reservations are created in their name.

## Actors and permissions

| Actor | Can | Cannot |
|---|---|---|
| Any user selected in the system | Create series for themselves | Create a series on behalf of someone else |
| Owner of the series | Cancel one date or all future dates | Change the series; cancel dates that have already started |

## Business rules

| ID | Rule | When violated |
|---|---|---|
| R1 | A series requires room, time, duration, pattern, start date and end | A notice says what is missing; the review does not open |
| R2 | The pattern is weekly (one weekday) or monthly (the first, second, third, fourth or last occurrence of a weekday in the month) | Other patterns are not offered |
| R3 | The series ends after a number of occurrences or on an end date; the end date is included if it matches the pattern | A notice is shown; a series without an end is not possible |
| R4 | The last date is at most 6 months after the start date | A notice states the limit; the review does not open |
| R5 | The pattern and the end must produce at least 2 dates | A notice is shown; the review does not open |
| R6 | The first occurrence is the first date matching the pattern on or after the start date entered | Not applicable; the review shows the exact dates |
| R7 | The start date cannot be a past day. If the first date is today and the time has already passed, the series starts on the next date of the pattern | A notice is shown for a start date in the past |
| R8 | Each date follows today's reservation rules: 30-minute steps, up to 4 hours, between 08:00 and 20:00, no overlap in the room | The same notices as today; an overlap appears as a conflict in the review |
| R9 | For a date with a conflict, the system suggests every free block of the same room, on the same day and with the same duration | If there is no free block, the person is told so and can only skip the date |
| R10 | Every conflict must be resolved, by picking another block or skipping the date, before confirming | The confirmation is not accepted, and the pending dates are pointed out |
| R11 | Skipped dates are not made up at the end of the series | Not applicable |
| R12 | At least 1 date must remain to confirm | A notice is shown; nothing is booked |
| R13 | Confirming books all the remaining dates or none of them | If a date was taken in the meantime, nothing is booked; the person returns to the review with the new conflicts marked and their choices kept |
| R14 | Only the owner cancels: one date, or all the dates that have not started yet | The same notice as today |

## States and transitions

The feature adds no state. Each date is a reservation that is confirmed or cancelled, as today.

## Exceptions and edge cases

- Cancelling all future dates: dates that have passed or were already cancelled do not change and stay in the history.
- A date with no conflict that the person does not want, such as a holiday: they skip it in the review.
- Display in My reservations: the dates are listed one by one, marked as part of a series. The person cancels one date or all future dates from there.
- Display in the Agenda: the dates look like any other reservation.

## Scope

**In**

- Creating a weekly or monthly series for a room
- Reviewing the dates and resolving conflicts
- Booking all the dates together
- Marking the series in My reservations
- Cancelling one date or all future dates

**Out (explicitly)**

| Item | Note |
|---|---|
| Equipment | The request is for rooms only |
| Daily, every-two-weeks, several-weekdays and fixed-day-of-month patterns | Left for later |
| Changing a series | The person cancels the future dates and creates another series |
| Suggesting other rooms | Only the same room is suggested |
| Special treatment of holidays and weekends | The person skips the date in the review |
| Finding a room by number of people while creating a series | Stays on the Suggestions screen, for single-day reservations only |

## Existing rules checked

| Existing rule | KB source | Effect |
|---|---|---|
| Reservations align to 30 minutes, last at most 4 hours, stay within 08:00–20:00 of one day (America/Sao_Paulo) and start in the future | `knowledge/architecture/exports.md § Reservation rules` | keeps, for each date |
| No two confirmed reservations of the same resource overlap | `knowledge/architecture/exports.md § Reservation rules` | keeps, for each date |
| Only the owner cancels, and only before the start | `knowledge/architecture/exports.md § Reservation rules` | keeps |
| Reservations are cancelled one at a time | `knowledge/architecture/exports.md § HTTP routes` | changes: all future dates of a series can be cancelled together |
| Reservations are made one at a time, from the Agenda or from Suggestions | `knowledge/architecture/exports.md § Booking flow` | changes: one confirmation creates several reservations |

## Critical points and resolutions

| Point | Resolution | Alternatives discarded |
|---|---|---|
| Recurrence patterns | Weekly, and monthly by position in the month | Fixed day of the month; every two weeks, daily, several weekdays |
| Dates with a conflict | Resolve all of them before confirming | Booking only the free dates; blocking the whole series |
| Length of a series | At most 6 months | No limit |
| Cancellation | One date or all future dates | Only one date at a time |
| Suggested blocks | Same room and same duration | Other rooms at the original time |
| Skipped date | Not made up | Adding dates at the end |
| Room taken during the review | Nothing is booked; back to the review | None discussed |
| Changing a series | Not in this version | Editing time, room, pattern or end |

## Unconfirmed assumptions

None.

## Parked technical items

None.

## Not applicable

- Notifications: none were requested.
- External constraints: none were raised.
