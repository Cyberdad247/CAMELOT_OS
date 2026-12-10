// SPDX-License-Identifier: MIT
import { randomBytes, timingSafeEqual } from 'node:crypto';

/** Process-local, bounded upgrade tickets. Tickets never enter URLs or logs. */
export class OperatorAccess {
  private readonly tickets = new Map<string, { origin: string; expiresAt: number }>();

  constructor(
    private readonly token: string,
    private readonly origins: readonly string[],
    private readonly now: () => number = Date.now,
  ) {}

  authorized(value: string | undefined): boolean {
    if (!this.token || !value) return false;
    const expected = Buffer.from(this.token);
    const supplied = Buffer.from(value);
    return expected.length === supplied.length && timingSafeEqual(expected, supplied);
  }

  allowedOrigin(origin: string): boolean {
    return origin !== 'null' && this.origins.includes(origin);
  }

  issueTicket(origin: string): string | null {
    if (!this.token || !this.allowedOrigin(origin)) return null;
    for (const [key, entry] of this.tickets) {
      if (entry.expiresAt <= this.now()) this.tickets.delete(key);
    }
    if (this.tickets.size >= 1024) return null;
    const ticket = randomBytes(32).toString('hex');
    this.tickets.set(ticket, { origin, expiresAt: this.now() + 30_000 });
    return ticket;
  }

  consumeTicket(ticket: string, origin: string): boolean {
    const entry = this.tickets.get(ticket);
    if (!entry || entry.origin !== origin || !this.allowedOrigin(origin)) return false;
    this.tickets.delete(ticket);
    return entry.expiresAt > this.now();
  }
}
