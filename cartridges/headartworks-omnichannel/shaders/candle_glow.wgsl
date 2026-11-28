// WGSL Procedural Candle-Glow Shader
// Luxury Minimalist Brutalism Palette: Obsidian Void (#0B0B0E), Terracotta (#C86446), Luxora Gold (#D4AF37)
// High-efficiency, zero-overhead background glow with harmonic micro-flicker

struct Uniforms {
    resolution: vec2<f32>,
    time: f32,
    intensity: f32,
    glow_color_amber: vec3<f32>,
    glow_color_gold: vec3<f32>,
    void_color: vec3<f32>,
    aspect_ratio: f32,
};

@group(0) @binding(0) var<uniform> u: Uniforms;

struct VertexOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) uv: vec2<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) in_vertex_index: u32) -> VertexOutput {
    var out: VertexOutput;
    // Fullscreen triangle trick
    let x = f32(i32(in_vertex_index) / 2) * 4.0 - 1.0;
    let y = f32(i32(in_vertex_index) % 2) * 4.0 - 1.0;
    out.position = vec4<f32>(x, y, 0.0, 1.0);
    out.uv = vec2<f32>((x + 1.0) * 0.5, (1.0 - y) * 0.5);
    return out;
}

// Pseudo-random harmonic noise for natural candle wick flicker
fn hash(p: vec2<f32>) -> f32 {
    let q = fract(p * vec2<f32>(123.34, 456.21));
    return fract(dot(q, q + 45.32));
}

fn candle_flicker(t: f32) -> f32 {
    let s1 = sin(t * 3.8) * 0.03;
    let s2 = sin(t * 11.4 + 1.2) * 0.015;
    let s3 = sin(t * 23.7 + 4.1) * 0.008;
    return 1.0 + s1 + s2 + s3;
}

@fragment
fn fs_main(in: VertexOutput) -> @location(0) vec4<f32> {
    var uv = in.uv;
    // Center coordinate origin
    var centered = (uv - vec2<f32>(0.5, 0.45));
    centered.x *= u.aspect_ratio;

    let dist = length(centered);
    let flicker = candle_flicker(u.time);

    // Dynamic flame core gradient
    let flame_radius = 0.28 * flicker * u.intensity;
    let inner_core = smoothstep(flame_radius * 0.2, 0.0, dist);
    let mid_glow = smoothstep(flame_radius * 0.75, 0.0, dist);
    let outer_halo = smoothstep(flame_radius * 1.8, 0.0, dist);

    // Palette mixing
    // Void: #0B0B0E -> (0.043, 0.043, 0.055)
    // Terracotta: #C86446 -> (0.784, 0.392, 0.275)
    // Luxora Gold: #D4AF37 -> (0.831, 0.686, 0.216)
    var final_color = u.void_color;

    // Atmospheric warm scattering
    final_color += u.glow_color_amber * (outer_halo * 0.35);
    final_color += mix(u.glow_color_amber, u.glow_color_gold, mid_glow) * (mid_glow * 0.6);
    final_color += u.glow_color_gold * (inner_core * 0.75);

    // Subtle vignette
    let vignette = smoothstep(1.2, 0.2, length(uv - vec2<f32>(0.5, 0.5)));
    final_color *= vignette;

    return vec4<f32>(final_color, 1.0);
}
