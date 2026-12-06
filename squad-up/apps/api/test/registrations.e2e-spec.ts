import request from 'supertest';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { createUser, tokenFor, uniqueEmail } from './helpers/users';

const future = (days: number) => new Date(Date.now() + days * 86400000);

describe('Registrations and counters', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let admin: { id: string };
  const http = () => request(app.getHttpServer());
  const auth = (user: { id: string }) => ({ Authorization: `Bearer ${tokenFor(app, user)}` });

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await createUser(prisma, { email: uniqueEmail('admin'), role: 'ADMIN' });
  });
  afterAll(async () => {
    await app?.close();
  });

  const makeTournament = (maxTeams = 16, entryFee = 0) =>
    prisma.tournament.create({
      data: {
        name: 'Reg Cup',
        startDate: future(30),
        registrationDeadline: future(20),
        status: 'REGISTRATION_OPEN',
        maxTeams,
        entryFee,
      },
    });

  async function pendingTeam(tournamentId: string, playerCount = 5) {
    const captain = await createUser(prisma, { email: uniqueEmail('cap') });
    const team = await prisma.team.create({
      data: { name: 'Reg FC', captainId: captain.id, playerCount },
    });
    await prisma.tournamentTeam.create({ data: { tournamentId, teamId: team.id, status: 'PENDING' } });
    return { captain, team };
  }

  const seats = async (id: string) =>
    (await prisma.tournament.findUnique({ where: { id } }))!.registeredTeams;
  const regStatus = async (tournamentId: string, teamId: string) =>
    (await prisma.tournamentTeam.findUnique({
      where: { tournamentId_teamId: { tournamentId, teamId } },
    }))!.status;
  const confirm = (tid: string, teamId: string) =>
    http().patch(`/api/tournaments/${tid}/registrations/${teamId}/confirm`).set(auth(admin));
  const reject = (tid: string, teamId: string) =>
    http().patch(`/api/tournaments/${tid}/registrations/${teamId}/reject`).set(auth(admin));

  it('REG-1: confirming twice takes only one seat', async () => {
    const t = await makeTournament();
    const { team } = await pendingTeam(t.id);
    await confirm(t.id, team.id).expect(200);
    await confirm(t.id, team.id).expect(200);
    expect(await seats(t.id)).toBe(1);
  });

  it('REG-2: rejecting never frees a seat that was not taken, and never goes negative', async () => {
    const t = await makeTournament();
    const pending = await pendingTeam(t.id);
    await reject(t.id, pending.team.id).expect(200);
    await reject(t.id, pending.team.id).expect(200);
    expect(await seats(t.id)).toBe(0);

    const approved = await pendingTeam(t.id);
    await confirm(t.id, approved.team.id).expect(200);
    expect(await seats(t.id)).toBe(1);
    await reject(t.id, approved.team.id).expect(200);
    await reject(t.id, approved.team.id).expect(200);
    expect(await seats(t.id)).toBe(0);
  });

  it('REG-3: a full tournament refuses another confirmation and leaves it pending', async () => {
    const t = await makeTournament(1);
    const a = await pendingTeam(t.id);
    const b = await pendingTeam(t.id);
    await confirm(t.id, a.team.id).expect(200);
    await confirm(t.id, b.team.id).expect(400);
    expect(await seats(t.id)).toBe(1);
    expect(await regStatus(t.id, b.team.id)).toBe('PENDING');
  });

  it('REG-4: a rejected team can resubmit, and the entry fee invoice is recreated', async () => {
    const t = await makeTournament(16, 1000);
    const { captain, team } = await pendingTeam(t.id);
    await reject(t.id, team.id).expect(200);
    expect(await regStatus(t.id, team.id)).toBe('REJECTED');

    await http()
      .post(`/api/tournaments/${t.id}/register`)
      .set(auth(captain))
      .send({ teamId: team.id })
      .expect(201);
    expect(await regStatus(t.id, team.id)).toBe('PENDING');
    const pending = await prisma.payment.count({
      where: { tournamentId: t.id, teamId: team.id, status: 'PENDING' },
    });
    expect(pending).toBe(1);

    // and a team that is already pending still cannot register twice
    await http()
      .post(`/api/tournaments/${t.id}/register`)
      .set(auth(captain))
      .send({ teamId: team.id })
      .expect(400);
  });

  it('REG-5: the old team-side approval routes are gone', async () => {
    const t = await makeTournament();
    const { team } = await pendingTeam(t.id);
    const reg = await prisma.tournamentTeam.findUnique({
      where: { tournamentId_teamId: { tournamentId: t.id, teamId: team.id } },
    });
    await http().patch(`/api/teams/registrations/${reg!.id}/approve`).set(auth(admin)).expect(404);
    await http().patch(`/api/teams/registrations/${reg!.id}/reject`).set(auth(admin)).expect(404);
  });

  it('REG-6: roster removal works for email-only players and keeps playerCount exact', async () => {
    const captain = await createUser(prisma, { email: uniqueEmail('cap') });
    const member = await createUser(prisma, { email: uniqueEmail('member') });
    const team = await prisma.team.create({ data: { name: 'Roster FC', captainId: captain.id, playerCount: 3 } });
    const capRow = await prisma.teamPlayer.create({ data: { teamId: team.id, playerId: captain.id, playerName: 'Cap' } });
    const invited = await prisma.teamPlayer.create({
      data: { teamId: team.id, playerName: 'Invited', playerEmail: uniqueEmail('inv') },
    });
    await prisma.teamPlayer.create({ data: { teamId: team.id, playerId: member.id, playerName: 'Mem' } });
    const count = async () => (await prisma.team.findUnique({ where: { id: team.id } }))!.playerCount;

    // captain removes the email-only player by roster row id
    await http().delete(`/api/teams/${team.id}/players/${invited.id}`).set(auth(captain)).expect(204);
    expect(await count()).toBe(2);
    // repeating it is a 404 and changes nothing
    await http().delete(`/api/teams/${team.id}/players/${invited.id}`).set(auth(captain)).expect(404);
    expect(await count()).toBe(2);
    // the captain's own roster row cannot be removed through its row id
    await http().delete(`/api/teams/${team.id}/players/${capRow.id}`).set(auth(captain)).expect(400);
    expect(await count()).toBe(2);
    // a member can still leave by user id
    await http().delete(`/api/teams/${team.id}/players/${member.id}`).set(auth(member)).expect(204);
    expect(await count()).toBe(1);
  });

  it('REG-7: leaving a club twice, or as a non-member, does not skew memberCount', async () => {
    const owner = await createUser(prisma, { email: uniqueEmail('owner') });
    const joiner = await createUser(prisma, { email: uniqueEmail('joiner') });
    const outsider = await createUser(prisma, { email: uniqueEmail('outsider') });
    const club = await prisma.community.create({
      data: { name: 'Count FC', city: 'Lahore', country: 'Pakistan', createdById: owner.id, memberCount: 1 },
    });
    await prisma.communityMember.create({ data: { userId: owner.id, communityId: club.id, role: 'OWNER' } });
    const count = async () => (await prisma.community.findUnique({ where: { id: club.id } }))!.memberCount;

    await http().post(`/api/communities/${club.id}/leave`).set(auth(outsider)).expect(204);
    expect(await count()).toBe(1);

    await http().post(`/api/communities/${club.id}/join`).set(auth(joiner));
    await http().post(`/api/communities/${club.id}/join`).set(auth(joiner)); // double tap
    expect(await count()).toBe(2);

    await http().post(`/api/communities/${club.id}/leave`).set(auth(joiner)).expect(204);
    await http().post(`/api/communities/${club.id}/leave`).set(auth(joiner)).expect(204);
    expect(await count()).toBe(1);
  });
});
