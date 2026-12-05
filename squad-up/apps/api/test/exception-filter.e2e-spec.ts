import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

function run(exception: unknown) {
  const send = jest.fn();
  const status = jest.fn().mockReturnValue({ send });
  const host: any = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ url: '/test' }),
    }),
  };
  new HttpExceptionFilter().catch(exception, host);
  return { code: status.mock.calls[0][0], body: send.mock.calls[0][0] };
}

describe('HttpExceptionFilter', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  it('ERR-01: unexpected errors return a generic message, not internals', () => {
    const { code, body } = run(
      new Error('Unique constraint failed on the fields: (`firebaseUid`)'),
    );
    expect(code).toBe(500);
    expect(JSON.stringify(body)).not.toContain('firebaseUid');
  });

  it('ERR-02: a duplicate-record database error becomes a 409 without details', () => {
    const err = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed on the fields: (`email`)',
      { code: 'P2002', clientVersion: '5.22.0' },
    );
    const { code, body } = run(err);
    expect(code).toBe(409);
    expect(JSON.stringify(body)).not.toContain('email');
  });

  it('ERR-03: a missing-record database error becomes a 404', () => {
    const err = new Prisma.PrismaClientKnownRequestError('Record not found', {
      code: 'P2025',
      clientVersion: '5.22.0',
    });
    expect(run(err).code).toBe(404);
  });
});