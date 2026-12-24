import { ConcertExperience } from '@/components/christmas-concert/ConcertExperience';
// SPDX-License-Identifier: MIT
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Christmas 26 — Animated Concert',
  description:
    'A 24-track animated Christmas concert film in four acts and an encore, ported into Sovereign with live OpenCodex program notes.',
};

export default function ChristmasConcertPage() {
  return (
    <main>
      <ConcertExperience />
    </main>
  );
}
