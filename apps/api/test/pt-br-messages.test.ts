import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateReservationDto } from '../src/reservations/reservation.dto';
import { VIOLATIONS } from '../src/reservations/reservation-rules';

const ENGLISH = /\b(must|cannot|already|only|not found|between|should)\b/i;

describe('reservation error messages are in Brazilian Portuguese', () => {
  it('has no English wording in any violation message', () => {
    for (const [kind, { message }] of Object.entries(VIOLATIONS)) {
      assert.doesNotMatch(message, ENGLISH, kind);
    }
  });

  it('keeps the conflict message and status', () => {
    assert.equal(VIOLATIONS.CONFLICT.status, 409);
    assert.equal(
      VIOLATIONS.CONFLICT.message,
      'O recurso já está reservado nesse horário',
    );
  });

  it('reports a missing UTC offset in Portuguese', async () => {
    const dto = plainToInstance(CreateReservationDto, {
      resourceId: '3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e',
      start: '2026-12-09T13:00:00',
      end: '2026-12-09T14:30:00',
    });
    const errors = await validate(dto);
    const messages = errors.flatMap((e) => Object.values(e.constraints ?? {}));
    assert.ok(messages.includes('start deve incluir o fuso horário (UTC)'));
    assert.ok(messages.includes('end deve incluir o fuso horário (UTC)'));
  });
});
