import React, { useEffect, useRef, useState } from "react";

/**
 * Sir_Visage Directive: Deploy WebGPU WGSL procedural candle-glow background shaders with zero CLS impact.
 * Enforces Luxury Minimalist Brutalism (#0B0B0E, #C86446, #D4AF37).
 * Zero Cumulative Layout Shift (CLS) via fixed absolute containment and instant CSS gradient fallback.
 */

const WGSL_SHADER_CODE = `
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
    let x = f32(i32(in_vertex_index) / 2) * 4.0 - 1.0;
    let y = f32(i32(in_vertex_index) % 2) * 4.0 - 1.0;
    out.position = vec4<f32>(x, y, 0.0, 1.0);
    out.uv = vec2<f32>((x + 1.0) * 0.5, (1.0 - y) * 0.5);
    return out;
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
    var centered = (uv - vec2<f32>(0.5, 0.4));
    centered.x *= u.aspect_ratio;

    let dist = length(centered);
    let flicker = candle_flicker(u.time);

    let flame_radius = 0.32 * flicker * u.intensity;
    let inner_core = smoothstep(flame_radius * 0.2, 0.0, dist);
    let mid_glow = smoothstep(flame_radius * 0.75, 0.0, dist);
    let outer_halo = smoothstep(flame_radius * 1.9, 0.0, dist);

    var final_color = u.void_color;
    final_color += u.glow_color_amber * (outer_halo * 0.32);
    final_color += mix(u.glow_color_amber, u.glow_color_gold, mid_glow) * (mid_glow * 0.55);
    final_color += u.glow_color_gold * (inner_core * 0.7);

    let vignette = smoothstep(1.3, 0.25, length(uv - vec2<f32>(0.5, 0.5)));
    final_color *= vignette;

    return vec4<f32>(final_color, 1.0);
}
`;

export const CandleGlowShader: React.FC<{
  intensity?: number;
  className?: string;
}> = ({ intensity = 1.0, className = "" }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webGpuActive, setWebGpuActive] = useState<boolean>(false);

  useEffect(() => {
    let animationFrameId: number;
    let destroyed = false;

    async function initWebGPU() {
      if (!canvasRef.current) return;
      const nav = navigator as unknown as { gpu?: GPU };
      if (!nav.gpu) {
        // Fallback to CSS gradient, zero CLS impact
        return;
      }

      try {
        const adapter = await nav.gpu.requestAdapter({ powerPreference: "low-power" });
        if (!adapter) return;

        const device = await adapter.requestDevice();
        if (destroyed || !canvasRef.current) return;

        const canvas = canvasRef.current;
        const context = canvas.getContext("webgpu");
        if (!context) return;

        const format = nav.gpu.getPreferredCanvasFormat();
        context.configure({
          device,
          format,
          alphaMode: "premultiplied",
        });

        const shaderModule = device.createShaderModule({
          code: WGSL_SHADER_CODE,
        });

        const pipeline = device.createRenderPipeline({
          layout: "auto",
          vertex: {
            module: shaderModule,
            entryPoint: "vs_main",
          },
          fragment: {
            module: shaderModule,
            entryPoint: "fs_main",
            targets: [{ format }],
          },
          primitive: {
            topology: "triangle-list",
          },
        });

        // Uniform buffer: 12 floats = 48 bytes aligned to 64 bytes
        const uniformBuffer = device.createBuffer({
          size: 64,
          usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });

        const bindGroup = device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [{ binding: 0, resource: { buffer: uniformBuffer } }],
        });

        setWebGpuActive(true);

        const startTime = performance.now();

        function render() {
          if (destroyed || !canvasRef.current) return;

          const width = canvas.clientWidth || 300;
          const height = canvas.clientHeight || 150;
          if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
          }

          const elapsedSec = (performance.now() - startTime) / 1000.0;
          const aspect = width / Math.max(height, 1);

          // Pack uniforms:
          // [0..1] resolution (vec2)
          // [2] time (f32)
          // [3] intensity (f32)
          // [4..6] glow_amber (vec3) -> #C86446 (0.784, 0.392, 0.275)
          // [7] padding
          // [8..10] glow_gold (vec3) -> #D4AF37 (0.831, 0.686, 0.216)
          // [11] aspect_ratio
          // [12..14] void_color (vec3) -> #0B0B0E (0.043, 0.043, 0.055)
          const uniformData = new Float32Array(16);
          uniformData[0] = width;
          uniformData[1] = height;
          uniformData[2] = elapsedSec;
          uniformData[3] = intensity;
          // Amber (#C86446)
          uniformData[4] = 0.784;
          uniformData[5] = 0.392;
          uniformData[6] = 0.275;
          uniformData[7] = 0.0;
          // Gold (#D4AF37)
          uniformData[8] = 0.831;
          uniformData[9] = 0.686;
          uniformData[10] = 0.216;
          uniformData[11] = aspect;
          // Void (#0B0B0E)
          uniformData[12] = 0.043;
          uniformData[13] = 0.043;
          uniformData[14] = 0.055;
          uniformData[15] = 1.0;

          device.queue.writeBuffer(uniformBuffer, 0, uniformData);

          const commandEncoder = device.createCommandEncoder();
          const textureView = context.getCurrentTexture().createView();

          const renderPass = commandEncoder.beginRenderPass({
            colorAttachments: [
              {
                view: textureView,
                clearValue: { r: 0.043, g: 0.043, b: 0.055, a: 1.0 },
                loadOp: "clear",
                storeOp: "store",
              },
            ],
          });

          renderPass.setPipeline(pipeline);
          renderPass.setBindGroup(0, bindGroup);
          renderPass.draw(3, 1, 0, 0);
          renderPass.end();

          device.queue.submit([commandEncoder.finish()]);
          animationFrameId = requestAnimationFrame(render);
        }

        animationFrameId = requestAnimationFrame(render);
      } catch (e) {
        // Fallback to CSS background with zero CLS
        console.warn("[WebGPU Candle Glow]: Fallback to static CSS radial gradient", e);
      }
    }

    initWebGPU();

    return () => {
      destroyed = true;
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
    };
  }, [intensity]);

  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 w-full h-full pointer-events-none -z-10 overflow-hidden ${className}`}
      style={{
        // Guaranteed CLS = 0 baseline background:
        backgroundColor: "#0B0B0E",
        backgroundImage: !webGpuActive
          ? "radial-gradient(ellipse 65% 55% at 50% 40%, rgba(200, 100, 70, 0.28) 0%, rgba(212, 175, 55, 0.12) 35%, rgba(11, 11, 14, 0.98) 75%)"
          : "none",
      }}
    >
      <canvas
        ref={canvasRef}
        className={`w-full h-full block transition-opacity duration-1000 ${
          webGpuActive ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
};
