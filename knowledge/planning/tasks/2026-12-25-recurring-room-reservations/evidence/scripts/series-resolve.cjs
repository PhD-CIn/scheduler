// Shared by AC-08 to AC-14, on top of series-page.cjs: other users' bookings and the review rows.
// Run against a fresh start-scratch.sh database. Each AC has its own room and weekday; a rerun
// first cancels whatever is booked on the dates it uses.
const { run, assert, addDays, br, start } = require('./series-page.cjs');

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const WEEKDAYS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
// S is a Monday: 4 weekly dates on a weekday from Monday (1) to Friday (5).
const datesOn = (weekday) => [0, 7, 14, 21].map((n) => addDays(start, weekday - 1 + n));
const at = (date, time) => `${date}T${time}:00-03:00`;

async function api(url, userId, body) {
  const response = await fetch(`${BASE}/api${url}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(userId && { 'X-User-Id': userId }) },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, json: await response.json() };
}

// The screen's user (first by name), another user, and the room with that name.
async function setup(roomName, weekday) {
  const { json: users } = await api('/users');
  const [me, other] = users;
  const { json: rooms } = await api('/resources?type=ROOM', me.id);
  const room = rooms.find((r) => r.name === roomName);
  const dates = datesOn(weekday);
  for (const date of dates) {
    const { json: booked } = await api(`/resources/${room.id}/reservations?date=${date}`, me.id);
    for (const reservation of booked) {
      await api(`/reservations/${reservation.id}/cancel`, reservation.user.id, {});
    }
  }
  const book = async (date, from, to) => {
    const { status } = await api('/reservations', other.id, {
      resourceId: room.id,
      start: at(date, from),
      end: at(date, to),
    });
    assert.equal(status, 201, `booking ${date} ${from}-${to} answered ${status}`);
  };
  const mine = async () =>
    (await api('/me/reservations?scope=upcoming', me.id)).json.filter(
      (r) => r.resource.id === room.id && r.status === 'CONFIRMED' && dates.includes(r.start.slice(0, 10)),
    );
  const form = { room: roomName, weekday: WEEKDAYS[weekday], time: '10:00', duration: '60' };
  return { me, other, room, dates, book, mine, form };
}

// Every free block of 1 hour on a day where only [from, to) is taken, computed from the opening hours.
function hourBlocks(taken) {
  const label = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  const blocks = [];
  for (let minute = 8 * 60; minute + 60 <= 20 * 60; minute += 30) {
    const [from, to] = [label(minute), label(minute + 60)];
    if (taken.every(([a, b]) => to <= a || from >= b)) blocks.push(`${from}–${to}`);
  }
  return blocks;
}

const rowTools = ({ main, rows }) => {
  const row = (date) => rows.filter({ hasText: br(date) });
  return {
    row,
    status: (date, text) => row(date).getByText(text, { exact: true }).waitFor(),
    skip: (date) => row(date).getByRole('button', { name: 'Pular' }).click(),
    pick: (date, block) => row(date).getByRole('button', { name: block }).click(),
    confirm: () => main.getByRole('button', { name: 'Confirmar' }).click(),
    say: (text) => main.getByText(text, { exact: true }).waitFor(),
  };
};

module.exports = { run, assert, br, setup, hourBlocks, rowTools, api, at, BASE };
