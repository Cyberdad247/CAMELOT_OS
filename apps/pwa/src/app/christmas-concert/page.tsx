import { ConcertExperience } from '@/components/christmas-concert/ConcertExperience';
// SPDX-License-Identifier: MIT
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Christmas 26 — Animated Concert',
  description:
    'A 23-song animated Christmas concert film in four acts, ported into Sovereign with live OpenCodex program notes.',
};

export default function ChristmasConcertPage() {
  return (
    <main>
      <ConcertExperience />
    </main>
  );
}
