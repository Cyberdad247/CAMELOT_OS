// SPDX-License-Identifier: MIT
// GENERATED from Cyberdad247/christmas-26-animated-concert
// (generator/manifest.json @ 0b9d583, synced 2026-12-20 into
// .camelot/staging/repos/). Covers all 24 tracks: the 23 originals plus the
// London Frost encore. Titles, durations, casts and skit markers are exact
// copies of the upstream manifest — never edit by hand; regenerate from the
// manifest instead.

export interface ConcertAct {
  n: number;
  title: string;
  function: string;
  music: string;
}

export interface ConcertTrack {
  n: number;
  title: string;
  slug: string;
  cover: boolean;
  act: number;
  headlineCast: string[];
  composition: string;
  /** Bare MP3 filename from the manifest (audio itself is not shipped). */
  audioFile: string;
  duration: string;
  durationSeconds: number;
  /** Skit marker before the track. Null for the encore (track 24). */
  skitBefore: string | null;
  artwork: string;
}

export interface ConcertCastMember {
  name: string;
  role: string;
  signatureLight: string;
}

export const CONCERT_TITLE = 'Christmas 26';
export const CONCERT_SUBTITLE = 'Animated Concert';
export const CONCERT_SPINE = "dreams don't come true… visions do";
export const CONCERT_CREDIT = 'Made by Invisioned Marketing Inc.';
export const CONCERT_RUNTIME_NOTE =
  '24 tracks · four acts and an encore · runtime ~2:08 with skits and cinematic realistic bookends';
export const CONCERT_TOTALS = {
  songs: 24,
  music: '99:41',
  skits: 24,
  filmEstimate: 'music + skits + bookends and encore (~2:08)',
} as const;

export const CONCERT_ACTS: ConcertAct[] = [
  {
    n: 1,
    title: 'Arrival',
    function: 'The town assembles; Gold Tree lit.',
    music: '25:44',
  },
  {
    n: 2,
    title: 'Hearts',
    function: "Indoors: warmth, outsider leads, queens' love songs, heartbreak-and-healing.",
    music: '24:04',
  },
  {
    n: 3,
    title: 'The Long Night',
    function: 'Midnight ball, the still center (15), the rebuild.',
    music: '19:48',
  },
  {
    n: 4,
    title: 'Dawn',
    function: 'Generosity at sunrise, wonder, faith, homecoming. Every chair filled.',
    music: '25:31',
  },
  {
    n: 5,
    title: 'Encore',
    function: 'London Frost joins after the four original acts.',
    music: '4:34',
  },
];

export const CONCERT_CAST: ConcertCastMember[] = [
  {
    name: 'Vizion Wealth',
    role: 'Host/narrator-elder, director between worlds',
    signatureLight: 'anime cel light, deep green + gold',
  },
  {
    name: 'Resonance (Sir Jide, Sir Tayo, Dame Ife)',
    role: 'Brothers + sister, African Wakandan-type culture',
    signatureLight: 'warm gold + royal accents',
  },
  {
    name: 'TRI (Queen Ruby, Queen Emerald, Queen Gold)',
    role: 'Three queens, Hercules/Muses flavor; never triplets',
    signatureLight: 'ruby / emerald / gold',
  },
  {
    name: 'Mr. G (Mr. C.A.A.W.)',
    role: 'Green-furred Southern trap gangsta; reluctant stage manager in skits',
    signatureLight: 'green + gold',
  },
  {
    name: 'The Breakout Boyz',
    role: 'Four-member crew/band; rigging + lighting in skits',
    signatureLight: 'chrome + streetlight amber',
  },
  {
    name: 'Sir Julián Sol',
    role: 'Golden-voiced Latino bandleader/conductor',
    signatureLight: 'amber',
  },
];

export const CONCERT_TRACKS: ConcertTrack[] = [
  {
    n: 1,
    title: 'jingle bell rock',
    slug: 'jingle-bell-rock',
    cover: false,
    act: 1,
    headlineCast: ['resonance', 'breakout_boyz'],
    composition: 'symmetry',
    audioFile: '01 - jingle bell rock.mp3',
    duration: '4:11',
    durationSeconds: 250.8,
    skitBefore: 'S0',
    artwork: '/christmas-concert/artwork/01.jpg',
  },
  {
    n: 2,
    title: 'silver',
    slug: 'silver',
    cover: false,
    act: 1,
    headlineCast: ['julian_sol'],
    composition: 'asymmetry',
    audioFile: '02 - silver.mp3',
    duration: '5:22',
    durationSeconds: 322.4,
    skitBefore: 'S1',
    artwork: '/christmas-concert/artwork/02.jpg',
  },
  {
    n: 3,
    title: 'coming to town',
    slug: 'coming-to-town',
    cover: false,
    act: 1,
    headlineCast: ['resonance'],
    composition: 'symmetry',
    audioFile: '03 - coming to town.mp3',
    duration: '4:22',
    durationSeconds: 261.56,
    skitBefore: 'S2',
    artwork: '/christmas-concert/artwork/03.jpg',
  },
  {
    n: 4,
    title: 'mr.grinch',
    slug: 'mr-grinch',
    cover: false,
    act: 1,
    headlineCast: ['mr_g'],
    composition: 'asymmetry',
    audioFile: '04 - mr.grinch.mp3',
    duration: '3:11',
    durationSeconds: 190.76,
    skitBefore: 'S3',
    artwork: '/christmas-concert/artwork/04.jpg',
  },
  {
    n: 5,
    title: 'Santa Claus',
    slug: 'santa-claus',
    cover: false,
    act: 1,
    headlineCast: ['resonance', 'tri'],
    composition: 'symmetry',
    audioFile: '05 - Santa Claus.mp3',
    duration: '4:23',
    durationSeconds: 263.16,
    skitBefore: 'S4',
    artwork: '/christmas-concert/artwork/05.jpg',
  },
  {
    n: 6,
    title: 'jingle bells',
    slug: 'jingle-bells',
    cover: false,
    act: 1,
    headlineCast: ['breakout_boyz', 'resonance'],
    composition: 'symmetry',
    audioFile: '06 - jingle bells.mp3',
    duration: '4:16',
    durationSeconds: 255.56,
    skitBefore: 'S5',
    artwork: '/christmas-concert/artwork/06.jpg',
  },
  {
    n: 7,
    title: 'gilded winter',
    slug: 'gilded-winter',
    cover: false,
    act: 2,
    headlineCast: ['julian_sol'],
    composition: 'asymmetry',
    audioFile: '07 - gilded winter.mp3',
    duration: '3:47',
    durationSeconds: 227.16,
    skitBefore: 'S6',
    artwork: '/christmas-concert/artwork/07.jpg',
  },
  {
    n: 8,
    title: 'Rudolph red nose',
    slug: 'rudolph-red-nose',
    cover: false,
    act: 2,
    headlineCast: ['resonance'],
    composition: 'asymmetry',
    audioFile: '08 - Rudolph red nose.mp3',
    duration: '3:41',
    durationSeconds: 221.0,
    skitBefore: 'S7',
    artwork: '/christmas-concert/artwork/08.jpg',
  },
  {
    n: 9,
    title: 'Only You Under My Tree',
    slug: 'only-you-under-my-tree',
    cover: false,
    act: 2,
    headlineCast: ['tri'],
    composition: 'symmetry',
    audioFile: '09 - Only You Under My Tree.mp3',
    duration: '3:52',
    durationSeconds: 232.36,
    skitBefore: 'S8',
    artwork: '/christmas-concert/artwork/09.jpg',
  },
  {
    n: 10,
    title: "Gettin' Nuttin' For Christmas (Remix)",
    slug: 'gettin-nuttin-for-christmas-remix',
    cover: true,
    act: 2,
    headlineCast: ['mr_g'],
    composition: 'asymmetry',
    audioFile: "10 - Gettin' Nuttin' For Christmas (Remix).mp3",
    duration: '3:37',
    durationSeconds: 217.2,
    skitBefore: 'S9',
    artwork: '/christmas-concert/artwork/10.jpg',
  },
  {
    n: 11,
    title: 'Only You Under My Tree (Remix)',
    slug: 'only-you-under-my-tree-remix',
    cover: true,
    act: 2,
    headlineCast: ['tri'],
    composition: 'symmetry',
    audioFile: '11 - Only You Under My Tree (Remix).mp3',
    duration: '4:37',
    durationSeconds: 277.2,
    skitBefore: 'S10',
    artwork: '/christmas-concert/artwork/11.jpg',
  },
  {
    n: 12,
    title: 'Last December',
    slug: 'last-december',
    cover: false,
    act: 2,
    headlineCast: ['breakout_boyz', 'tri'],
    composition: 'symmetry',
    audioFile: '12 - Last December.mp3',
    duration: '4:29',
    durationSeconds: 268.6,
    skitBefore: 'S11',
    artwork: '/christmas-concert/artwork/12.jpg',
  },
  {
    n: 13,
    title: 'last Christmas',
    slug: 'last-christmas',
    cover: false,
    act: 3,
    headlineCast: ['tri', 'mr_g'],
    composition: 'symmetry',
    audioFile: '13 - last Christmas.mp3',
    duration: '3:30',
    durationSeconds: 210.0,
    skitBefore: 'S12',
    artwork: '/christmas-concert/artwork/13.jpg',
  },
  {
    n: 14,
    title: 'North Pole Bounce (Remix)',
    slug: 'north-pole-bounce-remix',
    cover: true,
    act: 3,
    headlineCast: ['mr_g', 'breakout_boyz'],
    composition: 'asymmetry',
    audioFile: '14 - North Pole Bounce (Remix).mp3',
    duration: '3:29',
    durationSeconds: 208.64,
    skitBefore: 'S13',
    artwork: '/christmas-concert/artwork/14.jpg',
  },
  {
    n: 15,
    title: 'alone December',
    slug: 'alone-december',
    cover: false,
    act: 3,
    headlineCast: ['julian_sol'],
    composition: 'asymmetry',
    audioFile: '15 - alone December.mp3',
    duration: '5:01',
    durationSeconds: 300.76,
    skitBefore: 'S14',
    artwork: '/christmas-concert/artwork/15.jpg',
  },
  {
    n: 16,
    title: 'Dancing around the tree',
    slug: 'dancing-around-the-tree',
    cover: false,
    act: 3,
    headlineCast: ['julian_sol', 'breakout_boyz'],
    composition: 'symmetry',
    audioFile: '16 - Dancing around the tree.mp3',
    duration: '3:47',
    durationSeconds: 227.16,
    skitBefore: 'S15',
    artwork: '/christmas-concert/artwork/16.jpg',
  },
  {
    n: 17,
    title: 'most wonderful time',
    slug: 'most-wonderful-time',
    cover: false,
    act: 3,
    headlineCast: ['julian_sol', 'resonance'],
    composition: 'symmetry',
    audioFile: '17 - most wonderful time.mp3',
    duration: '4:02',
    durationSeconds: 241.6,
    skitBefore: 'S16',
    artwork: '/christmas-concert/artwork/17.jpg',
  },
  {
    n: 18,
    title: 'Joy to the World',
    slug: 'joy-to-the-world',
    cover: false,
    act: 4,
    headlineCast: ['mr_g', 'tri', 'julian_sol'],
    composition: 'symmetry',
    audioFile: '18 - Joy to the World.mp3',
    duration: '5:06',
    durationSeconds: 306.0,
    skitBefore: 'S17',
    artwork: '/christmas-concert/artwork/18.jpg',
  },
  {
    n: 19,
    title: "what's this",
    slug: 'what-s-this',
    cover: false,
    act: 4,
    headlineCast: ['julian_sol'],
    composition: 'asymmetry',
    audioFile: "19 - what's this.mp3",
    duration: '3:41',
    durationSeconds: 220.8,
    skitBefore: 'S18',
    artwork: '/christmas-concert/artwork/19.jpg',
  },
  {
    n: 20,
    title: 'best for him',
    slug: 'best-for-him',
    cover: false,
    act: 4,
    headlineCast: ['vizion_wealth'],
    composition: 'symmetry',
    audioFile: '20 - best for him.mp3',
    duration: '4:36',
    durationSeconds: 275.52,
    skitBefore: 'S19',
    artwork: '/christmas-concert/artwork/20.jpg',
  },
  {
    n: 21,
    title: 'best 4 him prt.2 (Remix)',
    slug: 'best-4-him-prt-2-remix',
    cover: true,
    act: 4,
    headlineCast: ['vizion_wealth', 'resonance'],
    composition: 'symmetry',
    audioFile: '21 - best 4 him prt.2 (Remix).mp3',
    duration: '4:07',
    durationSeconds: 246.76,
    skitBefore: 'S20',
    artwork: '/christmas-concert/artwork/21.jpg',
  },
  {
    n: 22,
    title: 'let it falll',
    slug: 'let-it-falll',
    cover: false,
    act: 4,
    headlineCast: ['julian_sol'],
    composition: 'asymmetry',
    audioFile: '22 - let it falll.mp3',
    duration: '4:09',
    durationSeconds: 249.12,
    skitBefore: 'S21',
    artwork: '/christmas-concert/artwork/22.jpg',
  },
  {
    n: 23,
    title: 'please get here',
    slug: 'please-get-here',
    cover: false,
    act: 4,
    headlineCast: ['resonance', 'vizion_wealth'],
    composition: 'symmetry',
    audioFile: '23 - please get here.mp3',
    duration: '3:53',
    durationSeconds: 233.2,
    skitBefore: 'S22',
    artwork: '/christmas-concert/artwork/23.jpg',
  },
  {
    n: 24,
    title: 'This Christmas',
    slug: 'this-christmas',
    cover: true,
    act: 5,
    headlineCast: ['london_frost'],
    composition: 'symmetry',
    audioFile: '24 - This Christmas.mp3',
    duration: '4:34',
    durationSeconds: 273.98,
    skitBefore: null,
    artwork: '/christmas-concert/artwork/24.jpg',
  },
];

export function tracksForAct(act: number): ConcertTrack[] {
  return CONCERT_TRACKS.filter((track) => track.act === act);
}
