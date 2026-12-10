import { describe, expect, it } from 'vitest';
import { OperatorAccess } from './operator-auth';

describe('operator access boundary', () => {
  it('rejects missing, wrong and unconfigured identities', () => {
    const access = new OperatorAccess('secret', ['https://cockpit.example']);
    expect(access.authorized(undefined)).toBe(false);
    expect(access.authorized('wrong')).toBe(false);
    expect(access.authorized('secret')).toBe(true);
    expect(new OperatorAccess('', []).authorized('')).toBe(false);
  });
  it('binds a one-use ticket to its allowed origin and expiry', () => {
    let now = 1000;
    const access = new OperatorAccess('secret', ['https://cockpit.example'], () => now);
    expect(access.issueTicket('https://evil.example')).toBeNull();
    const ticket = access.issueTicket('https://cockpit.example');
    expect(ticket).toBeTruthy();
    expect(access.consumeTicket(ticket ?? '', 'https://evil.example')).toBe(false);
    expect(access.consumeTicket(ticket ?? '', 'https://cockpit.example')).toBe(true);
    expect(access.consumeTicket(ticket ?? '', 'https://cockpit.example')).toBe(false);
    const expired = access.issueTicket('https://cockpit.example');
    now += 30001;
    expect(access.consumeTicket(expired ?? '', 'https://cockpit.example')).toBe(false);
  });
});
