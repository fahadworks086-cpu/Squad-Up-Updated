import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ConfigService } from '@nestjs/config';
import { EmailService } from '../src/common/email/email.service';
import { escapeHtml, oneLine, webBaseUrl } from '../src/common/email/html';
import { CreateTeamDto } from '../src/teams/dto/create-team.dto';
import { AddPlayerDto } from '../src/teams/dto/add-player.dto';

// These tests build the email text only. They never send anything.
const service = (env: Record<string, string> = {}) =>
  new EmailService({ get: (k: string) => env[k] } as unknown as ConfigService);

const base = {
  to: 'player@example.com',
  playerName: 'Sam',
  captainName: 'Cap',
  teamName: 'Lions',
};

describe('Invitation emails (EML)', () => {
  it('EML-1: names typed by a captain cannot add HTML or links to the email', () => {
    const mail = service().renderTeamInvitation({
      ...base,
      playerName: '<img src=x onerror=alert(1)>',
      captainName: '<a href="http://evil.example">Click</a>',
      teamName: '"><script>alert(1)</script>',
      city: "<b>Lahore</b> & 'co'",
      position: '<i>PIVOT</i>',
    });
    expect(mail.html).not.toContain('<script');
    expect(mail.html).not.toContain('<img src=x');
    expect(mail.html).not.toContain('href="http://evil.example"');
    expect(mail.html).not.toContain('<b>Lahore</b>');
    expect(mail.html).toContain('&lt;script&gt;');
    expect(mail.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(mail.html).toContain('&amp; &#39;co&#39;');
  });

  it('EML-2: line breaks in a name cannot add mail headers or fake lines', () => {
    const mail = service().renderTeamInvitation({ ...base, teamName: 'Lions\r\nBcc: victim@example.com' });
    expect(mail.subject).not.toMatch(/[\r\n]/);
    expect(mail.text).not.toMatch(/Bcc:.*\n/);
    expect(oneLine('a\r\nb\tc')).toBe('a b c');
    expect(oneLine('x'.repeat(500)).length).toBe(120);
  });

  it('EML-3: the sign-in link uses WEB_URL, and the address in it is encoded', () => {
    const mail = service({ WEB_URL: 'https://squadup.example.com/' }).renderTeamInvitation({
      ...base,
      to: 'a+b@example.com',
    });
    expect(mail.appUrl).toBe('https://squadup.example.com/login?email=a%2Bb%40example.com');
    expect(mail.html).toContain('href="https://squadup.example.com/login?email=a%2Bb%40example.com"');
    expect(webBaseUrl({} as NodeJS.ProcessEnv)).toBe('http://localhost:5173');
    expect(webBaseUrl({ WEB_URL: 'javascript:alert(1)' } as NodeJS.ProcessEnv)).toBe('http://localhost:5173');
    expect(escapeHtml(`<&>"'`)).toBe('&lt;&amp;&gt;&quot;&#39;');
  });

  it('EML-4: sending is a no-op when email is not configured', async () => {
    await expect(service().sendTeamInvitationEmail(base)).resolves.toBe(false);
  });

  it('EML-5: invite lists are limited and emails must be real addresses', async () => {
    const ok = plainToInstance(CreateTeamDto, {
      name: 'Lions',
      players: [{ name: 'A', email: '' }, { name: 'B', email: ' B@Example.com ' }, { name: 'C' }],
    } as any);
    const okErrors = await validate(ok, { whitelist: true, forbidNonWhitelisted: true });
    const nested = okErrors.flatMap((e) => [e, ...(e.children ?? [])]);
    expect(nested.filter((e) => /email/.test(e.property))).toHaveLength(0);
    expect(ok.players![0].email).toBeUndefined();
    expect(ok.players![1].email).toBe('B@Example.com');

    const badEmail = plainToInstance(CreateTeamDto, { name: 'Lions', players: [{ name: 'A', email: 'not-an-email' }] } as any);
    expect((await validate(badEmail)).length).toBeGreaterThan(0);

    const tooMany = plainToInstance(CreateTeamDto, {
      name: 'Lions',
      players: Array.from({ length: 31 }, (_, i) => ({ name: `P${i}` })),
    } as any);
    expect((await validate(tooMany)).length).toBeGreaterThan(0);

    const blankAdd = plainToInstance(AddPlayerDto, { name: 'A', email: '' });
    expect(await validate(blankAdd)).toHaveLength(0);
    const badAdd = plainToInstance(AddPlayerDto, { email: 'x@@y' });
    expect((await validate(badAdd)).length).toBeGreaterThan(0);
    const longName = plainToInstance(AddPlayerDto, { name: 'x'.repeat(101) });
    expect((await validate(longName)).length).toBeGreaterThan(0);
  });
});
