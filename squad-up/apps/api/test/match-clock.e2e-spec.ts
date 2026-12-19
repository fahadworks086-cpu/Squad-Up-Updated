import request from 'supertest';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { createUser, tokenFor, uniqueEmail } from './helpers/users';
import { clockPayload, clockSecondsAt, nextClock } from '../src/matches/match-clock';

const at = (s: number) => new Date(1_700_000_000_000 + s * 1000);
const stopped = { status: 'SCHEDULED', startedAt: null, clockSeconds: 0, clockStartedAt: null };

describe('Match clock (CLK)', () => {
  it('CLK-1: the clock starts at kickoff and counts real time', () => {
    const live = { ...stopped, status: 'LIVE', startedAt: at(0), ...nextClock(stopped, 'LIVE', at(0)) };
    expect(live.clockStartedAt).toEqual(at(0));
    expect(clockSecondsAt(live, at(0))).toBe(0);
    expect(clockSecondsAt(live, at(125))).toBe(125);
  });

  it('CLK-2: half time stops the clock and the second half carries on from where it stopped', () => {
    const live = { status: 'LIVE', startedAt: at(0), clockSeconds: 0, clockStartedAt: at(0) };
    const half = { ...live, status: 'HALF_TIME', ...nextClock(live, 'HALF_TIME', at(1200)) };
    expect(half.clockSeconds).toBe(1200);
    expect(half.clockStartedAt).toBeNull();
    expect(clockSecondsAt(half, at(1800))).toBe(1200); // ten minutes of break do not count
    const second = { ...half, status: 'LIVE', ...nextClock(half, 'LIVE', at(1800)) };
    expect(clockSecondsAt(second, at(1860))).toBe(1260);
  });

  it('CLK-3: the end of the match stops the clock, and a repeat does not change it', () => {
    const live = { status: 'LIVE', startedAt: at(0), clockSeconds: 600, clockStartedAt: at(100) };
    const done = { ...live, status: 'COMPLETED', ...nextClock(live, 'COMPLETED', at(400)) };
    expect(done.clockSeconds).toBe(900);
    expect(done.clockStartedAt).toBeNull();
    expect(nextClock(done, 'COMPLETED', at(9999))).toEqual({ clockSeconds: 900, clockStartedAt: null });
    expect(nextClock(live, 'EXTRA_TIME', at(400))).toEqual({ clockSeconds: 600, clockStartedAt: at(100) });
  });

  it('CLK-4: a match that was already live before this change keeps counting from its start time', () => {
    const legacy = { status: 'LIVE', startedAt: at(0), clockSeconds: 0, clockStartedAt: null };
    expect(clockSecondsAt(legacy, at(300))).toBe(300);
    expect(clockPayload(legacy, at(300)).runningSince).toBe(at(0).toISOString());
    const half = nextClock(legacy, 'HALF_TIME', at(300));
    expect(half).toEqual({ clockSeconds: 300, clockStartedAt: null });
  });

  describe('over the API', () => {
    let app: NestFastifyApplication;
    let prisma: PrismaService;
    let admin: { id: string };
    const http = () => request(app.getHttpServer());
    const auth = () => ({ Authorization: `Bearer ${tokenFor(app, admin)}` });
    const day = 86400000;

    beforeAll(async () => {
      app = await createTestApp();
      prisma = app.get(PrismaService);
      admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN' });
    });
    afterAll(async () => {
      await app?.close();
    });

    async function makeMatch() {
      const tournament = await prisma.tournament.create({
        data: { name: 'Clock Cup', startDate: new Date(Date.now() + 10 * day), registrationDeadline: new Date(Date.now() + 5 * day), format: 'LEAGUE' },
      });
      const teams = [];
      for (let i = 0; i < 2; i++) {
        const captain = await createUser(prisma, { email: uniqueEmail('cap') });
        teams.push(await prisma.team.create({ data: { name: `T${i}`, captainId: captain.id } }));
      }
      return prisma.match.create({
        data: { tournamentId: tournament.id, homeTeamId: teams[0].id, awayTeamId: teams[1].id, scheduledAt: new Date() },
      });
    }
    const setStatus = (id: string, status: string) =>
      http().put(`/api/matches/${id}/status`).set(auth()).send({ status });
    const getClock = async (id: string) => (await http().get(`/api/matches/${id}`).set(auth()).expect(200)).body.data.clock;

    it('CLK-5: every viewer gets the same clock from the server', async () => {
      const match = await makeMatch();
      let clock = await getClock(match.id);
      expect(clock.seconds).toBe(0);
      expect(clock.runningSince).toBeNull();
      expect(typeof clock.serverNow).toBe('string');

      const started = await setStatus(match.id, 'LIVE').expect(200);
      expect(started.body.data.clock.runningSince).not.toBeNull();
      clock = await getClock(match.id);
      expect(clock.runningSince).not.toBeNull();

      await setStatus(match.id, 'HALF_TIME').expect(200);
      clock = await getClock(match.id);
      expect(clock.runningSince).toBeNull();
      expect(clock.seconds).toBeGreaterThanOrEqual(0);

      await setStatus(match.id, 'LIVE').expect(200);
      expect((await getClock(match.id)).runningSince).not.toBeNull();
      await setStatus(match.id, 'COMPLETED').expect(200);
      expect((await getClock(match.id)).runningSince).toBeNull();
    });
  });
});
