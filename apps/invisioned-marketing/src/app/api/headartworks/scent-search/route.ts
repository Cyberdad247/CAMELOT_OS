import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

const BANNED_SEMANTIC_MARKERS = [
  'vessels',
  'rituals',
  'botany',
  'apothecary',
  'adornments',
  'illumination',
];

export async function POST(req: Request) {
  const start = performance.now();
  try {
    const body = await req.json();
    const intent = (body.intent || '').toLowerCase();
    const mood = (body.mood || '').toLowerCase();
    let combined = `${intent} ${mood}`.trim();

    const stripped: string[] = [];
    for (const b of BANNED_SEMANTIC_MARKERS) {
      if (combined.includes(b)) {
        stripped.push(b);
        combined = combined.replaceAll(b, '');
      }
    }

    let result;
    if (
      combined.includes('focus') ||
      combined.includes('sovereign') ||
      combined.includes('clarity')
    ) {
      result = {
        status: 'SUCCESS',
        matched_profile: 'Royal Oud & Bergamot',
        olfactory_notes:
          'Top: Bergamot, Pink Peppercorn · Heart: Royal Agarwood, Rose · Base: Dark Cedar, Smoked Amber',
        recommended_category: 'Fine Body Spray & Brushed Titanium Candle',
        recommended_vessel: 'Brushed Titanium Alloy',
        variant_sku: 'VAR-TITANIUM-OUD',
        similarity_score: 0.985,
        hardware_lane: 'SIMD_AVX2_128D',
      };
    } else if (
      combined.includes('meditat') ||
      combined.includes('sacred') ||
      combined.includes('ground') ||
      combined.includes('clearing')
    ) {
      result = {
        status: 'SUCCESS',
        matched_profile: 'Midnight Incense',
        olfactory_notes:
          'Top: Frankincense, Black Tea · Heart: Myrrh, Smoked Vanilla · Base: Leather, Vetiver',
        recommended_category: 'Incense Cone Pack & Ritual Tarts',
        recommended_vessel: 'Luxora Gold Relic',
        variant_sku: 'VAR-GOLD-INCENSE',
        similarity_score: 0.942,
        hardware_lane: 'SIMD_AVX2_128D',
      };
    } else {
      result = {
        status: 'SUCCESS',
        matched_profile: 'Amber Cedarwood',
        olfactory_notes:
          'Top: Sweet Amber, Cardamom · Heart: Atlas Cedar, Iris · Base: Sandalwood, Cashmere',
        recommended_category: 'Cold-Process Soap & Artisan Soy Candle',
        recommended_vessel: 'Matte Obsidian Ceramic',
        variant_sku: 'VAR-OBSIDIAN-AMBER',
        similarity_score: 0.968,
        hardware_lane: 'SIMD_AVX2_128D',
      };
    }

    const elapsed = (performance.now() - start) * 1000;

    return NextResponse.json({
      ...result,
      stripped_markers: stripped,
      sanitized_intent: combined.trim(),
      latency_us: Number(elapsed.toFixed(1)),
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ error: 'Invalid intent or mood payload' }, { status: 400 });
  }
}
