# PRD: Room finder by headcount and duration

> Written by `prj-spec-refine` after the user confirms the final summary. Business only: what and why, never how.
> Status: `confirmed` · Date: 2026-12-15 · Task: `knowledge/planning/tasks/2026-12-15-room-finder/`

## Summary

Any user states how many people will attend, for how long and on which day; the system shows the rooms that fit the group with every free block for that duration, and the user books one of them in a click.

**Success measure:** a user finds and books a suitable room without opening any single resource's agenda.

## Main flow

1. The user opens "Encontrar sala" from the main navigation.
2. The user enters the number of people, the duration and the day (today is pre-filled).
3. The system lists the rooms that fit the group, each with its free blocks.
4. The user clicks a block and confirms.
5. The reservation is created; a success message shows the room and time, the results refresh, and the reservation appears in "Minhas reservas".

## Actors and permissions

| Actor | Can | Cannot |
|---|---|---|
| User selected in the header (any user) | Search and book a suggested block | Anything they cannot do today; no new restriction or role |

## Business rules

| ID | Rule | When violated |
|---|---|---|
| R1 | Number of people is a whole number of at least 1, with no maximum of its own. | The search does not run and the user sees which values are accepted. |
| R2 | Duration goes from 30 minutes to 4 hours, in 30-minute steps. | A message explains the limit. |
| R3 | The search covers one day chosen by the user (today pre-filled), between 08:00 and 20:00 America/Sao_Paulo. | No block outside those hours is ever shown. |
| R4 | Only rooms appear, and only those with a registered capacity greater than or equal to the number of people. Equipment and rooms without a capacity are left out. | The room does not appear. |
| R5 | A block is any start on a 30-minute boundary where the room is free for the whole duration and the block ends by 20:00. When the day is today, starts already past are left out. | The block does not appear. |
| R6 | Results are grouped by room, smallest capacity first, ties broken by name. Each room shows name, capacity and location; its blocks are listed in time order as start–end, with no limit on how many. | — |
| R7 | A room that fits the group but has no free block does not appear. | — |
| R8 | If no room can hold the group, the user is told so. | Message "Nenhuma sala comporta N pessoas", stating the largest capacity that exists. |
| R9 | If rooms fit the group but none is free for the requested duration that day, the user is told so. | Message "Nenhuma sala está livre por X h neste dia", suggesting a shorter duration or another day. |
| R10 | Booking a suggested block requires a confirmation and follows every existing reservation rule. | If someone else booked it first, the same conflict message the agenda shows today. |
| R11 | After a successful booking, a success message names the room and time and the results refresh: the booked block and the blocks overlapping it disappear. The reservation appears in "Minhas reservas". | — |
| R12 | The number of people is not recorded; the reservation is the same as one made from the agenda. | — |
| R13 | The search ignores reservations the user already holds in other rooms at the same time, as the system does today. | — |
| R14 | The day cannot be in the past; today is the earliest day the user can choose. | The user cannot pick a past day. |

## Exceptions and edge cases

- The group is larger than the largest room: R8 message.
- Rooms fit but none has a free block for the duration: R9 message.
- Another user books the chosen block between the search and the confirmation: R10 conflict message; the results refresh.
- The day is today and no start remains before 20:00: no block qualifies under R5, so the R9 message applies.

## Scope

**In**

- Search by number of people, duration and day.
- List of fitting rooms with their free blocks, ordered per R6.
- Booking directly from a suggested block, with confirmation.
- A "Encontrar sala" item in the main navigation, next to "Recursos" and "Minhas reservas".

**Out (explicitly)**

| Item | Note |
|---|---|
| Equipment | Only rooms carry a meaningful capacity. |
| Multi-day search or "next free date" | One chosen day keeps the first version small. |
| Splitting a group across several rooms | Not requested. |
| Filters by location or time-of-day preference | Not requested. |
| Recurring reservations | Not requested. |
| Recording the number of people on the reservation | R12: the reservation model stays as it is. |
| Notifications | The system has none today. |
| Changing the existing reservation rules | The feature reuses them unchanged. |

## Existing rules checked

| Existing rule | KB source | Effect |
|---|---|---|
| Reservations start and end on 30-minute boundaries; at most 4 hours | `knowledge/architecture/exports.md § Reservation rules` | keeps (R2, R5) |
| Same local day, 08:00–20:00 America/Sao_Paulo | `knowledge/architecture/exports.md § Reservation rules` | keeps (R3, R5) |
| Start strictly after now | `knowledge/architecture/exports.md § Reservation rules` | keeps (R5 hides past starts, R14 blocks past days) |
| No overlapping CONFIRMED reservation of the same resource; the agenda shows a conflict message on 409 | `knowledge/architecture/exports.md § Reservation rules`, `§ Booking flow` | keeps (R10) |
| A resource is a ROOM or EQUIPMENT; capacity is optional | `knowledge/architecture/data.md § Resource` | keeps (R4 leaves out equipment and rooms without capacity) |
| Any identified user (X-User-Id) may book; no roles | `knowledge/architecture/exports.md § HTTP routes` | keeps |
| No rule stops one user holding overlapping reservations of different resources (absent from the rules table) | `knowledge/architecture/exports.md § Reservation rules` | keeps (R13) |
| A reservation holds resource, user, start, end and status; no headcount | `knowledge/architecture/data.md § Reservation` | keeps (R12) |

## Critical points and resolutions

| Point | Resolution | Alternatives discarded |
|---|---|---|
| Search period | One day chosen by the user, today pre-filled (R3) | A range of days; first free opportunity from now |
| Duration limits | Same as booking today: 30 min to 4 h in 30-minute steps (R2) | Accepting durations longer than 4 h |
| Which room fits | Capacity ≥ people, registered capacity required, smallest first (R4, R6) | A cap on oversized rooms; including rooms without capacity |
| End of the flow | Book directly from a suggestion (R10) | Show options only |
| Meaning of "block" | Every start on a 30-minute boundary (R5) | Non-overlapping fixed blocks |
| Nothing fits | Two distinct messages (R8, R9) | One generic message |
| Number of people | Whole number ≥ 1, not recorded (R1, R12) | Storing it on the reservation |
| User's own simultaneous reservations | Ignored, as today (R13) | Hiding blocks where the user already has a reservation |
| Past day chosen (raised at the gate) | The day cannot be in the past (R14) | Allowing it and showing the R9 message |

## Unconfirmed assumptions

None.

## Parked technical items

None.

## Not applicable

- **States and transitions:** the feature adds no state; a reservation is created CONFIRMED as today.
- **Notifications:** the system has none and this feature adds none.
- **External constraints:** none raised during refinement.
