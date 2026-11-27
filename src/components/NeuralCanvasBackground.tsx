import { useEffect, useRef } from 'react';
import { getTemperatureMood } from '../utils/llmMath';

interface NeuralCanvasBackgroundProps {
  temperature: number;
  isStreaming: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
}

export function NeuralCanvasBackground({
  temperature,
  isStreaming,
}: NeuralCanvasBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ temperature, isStreaming });
  stateRef.current = { temperature, isStreaming };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const count = Math.min(52, Math.max(26, Math.floor((width * height) / 34000)));
    const particles: Particle[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.45,
      vy: (Math.random() - 0.5) * 0.45,
      radius: 1.3 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
    }));

    let rafId = 0;
    let tick = 0;

    const draw = () => {
      tick += 0.015;
      const { temperature: temp, isStreaming: active } = stateRef.current;
      const mood = getTemperatureMood(temp);
      const speedMul = prefersReducedMotion ? 0 : active ? 2.4 : 0.75 + temp * 0.45;

      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.x += p.vx * speedMul;
        p.y += p.vy * speedMul;
        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;
      }

      const maxDist = active ? 165 : 140;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * (active ? 0.24 : 0.12);
            ctx.strokeStyle = mood.accentHex;
            ctx.globalAlpha = alpha;
            ctx.lineWidth = active ? 1.15 : 0.85;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      for (const p of particles) {
        const pulse = 0.65 + 0.35 * Math.sin(tick * 2 + p.phase);
        ctx.globalAlpha = (active ? 0.65 : 0.38) * pulse;
        ctx.fillStyle = mood.accentHex;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * (active ? 1.25 : 1), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(rafId);
    };
  }, []);

  const mood = getTemperatureMood(temperature);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/* Ambient radial temperature-reactive aurora */}
      <div
        className="absolute -top-48 left-1/4 h-[520px] w-[520px] rounded-full blur-[140px] transition-colors duration-700"
        style={{
          background: mood.accentHex,
          opacity: isStreaming ? 0.18 : 0.11,
        }}
      />
      <div
        className="absolute -bottom-56 right-1/5 h-[480px] w-[480px] rounded-full bg-indigo-500 blur-[150px]"
        style={{ opacity: isStreaming ? 0.16 : 0.09 }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
