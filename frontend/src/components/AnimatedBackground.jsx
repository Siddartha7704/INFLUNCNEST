import { useEffect, useRef } from 'react';
import { useTheme } from '../context/ThemeContext';

const FIREFLY_COLORS = ['#D6FF78', '#C8FA4E', '#A3E635', '#F4FFB0'];

export default function AnimatedBackground() {
  const canvasRef = useRef(null);
  const { theme } = useTheme();
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches;
    const count = isMobile ? 18 : 42;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const mouse = { x: -9999, y: -9999, active: false };

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const handleMouseMove = (e) => {
      if (isMobile) return;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };

    const handleMouseLeave = () => {
      mouse.active = false;
    };

    window.addEventListener('resize', handleResize, { passive: true });
    if (!isMobile) {
      window.addEventListener('mousemove', handleMouseMove, { passive: true });
      window.addEventListener('mouseleave', handleMouseLeave, { passive: true });
    }

    const fireflies = Array.from({ length: count }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.18 + Math.random() * 0.42;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 1.4 + Math.random() * 2.8,
        glowRadius: 10 + Math.random() * 18,
        color: FIREFLY_COLORS[Math.floor(Math.random() * FIREFLY_COLORS.length)],
        phase: Math.random() * Math.PI * 2,
        blinkSpeed: 0.015 + Math.random() * 0.025,
        wanderPhase: Math.random() * Math.PI * 2,
      };
    });

    let rafId = null;

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);
      const isDark = themeRef.current === 'dark';

      for (const f of fireflies) {
        if (!prefersReduced) {
          // Gentle organic random drift
          f.wanderPhase += 0.012;
          f.vx += Math.cos(f.wanderPhase) * 0.008;
          f.vy += Math.sin(f.wanderPhase * 0.9) * 0.008;

          // Keep velocity smooth and slow
          const mag = Math.hypot(f.vx, f.vy);
          if (mag > 0.72) {
            f.vx = (f.vx / mag) * 0.72;
            f.vy = (f.vy / mag) * 0.72;
          }

          f.x += f.vx;
          f.y += f.vy;

          // Wrap smoothly around screen edges
          if (f.x < -30) f.x = width + 30;
          if (f.x > width + 30) f.x = -30;
          if (f.y < -30) f.y = height + 30;
          if (f.y > height + 30) f.y = -30;

          f.phase += f.blinkSpeed;
        }

        // Subtle mouse proximity interaction (desktop)
        let mouseBoost = 0;
        if (mouse.active && !isMobile && !prefersReduced) {
          const dx = f.x - mouse.x;
          const dy = f.y - mouse.y;
          const dist = Math.hypot(dx, dy);
          const interactRadius = 140;
          if (dist < interactRadius && dist > 1) {
            const factor = (interactRadius - dist) / interactRadius;
            mouseBoost = factor * 0.45;
            f.x += (dx / dist) * factor * 1.15;
            f.y += (dy / dist) * factor * 1.15;
          }
        }

        // Gentle blinking alpha
        const blink = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(f.phase));
        const baseAlpha = isDark ? blink : blink * 0.78;
        const alpha = Math.min(1, baseAlpha + mouseBoost);

        // Soft outer golden-green halo
        const haloSize = f.glowRadius * (1 + mouseBoost * 0.65);
        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, haloSize);
        if (isDark) {
          grad.addColorStop(0, f.color);
          grad.addColorStop(0.28, 'rgba(163, 230, 53, 0.45)');
          grad.addColorStop(1, 'rgba(6, 31, 32, 0)');
        } else {
          grad.addColorStop(0, '#64952B');
          grad.addColorStop(0.35, 'rgba(163, 230, 53, 0.42)');
          grad.addColorStop(1, 'rgba(236, 248, 215, 0)');
        }

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, haloSize, 0, Math.PI * 2);
        ctx.fill();

        // Bright firefly core
        ctx.fillStyle = isDark ? f.color : '#64952B';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius * (1 + mouseBoost * 0.3), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  return (
    <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
      {/* Subtle Ambient Secondary Forest/Meadow Glows */}
      <div
        className="absolute -top-36 -left-24 w-[520px] h-[520px] rounded-full blur-[120px] opacity-40 dark:opacity-55 animate-float-slow"
        style={{
          background:
            theme === 'dark'
              ? 'radial-gradient(circle, #18392E 0%, transparent 72%)'
              : 'radial-gradient(circle, #B4E4AE 0%, transparent 72%)',
        }}
      />
      <div
        className="absolute bottom-0 right-0 w-[560px] h-[560px] rounded-full blur-[130px] opacity-35 dark:opacity-45 animate-float-reverse"
        style={{
          background:
            theme === 'dark'
              ? 'radial-gradient(circle, rgba(163,230,53,0.16) 0%, transparent 70%)'
              : 'radial-gradient(circle, #B4E4AE 0%, transparent 70%)',
        }}
      />
      <div className="absolute inset-0 bg-grid-pattern opacity-60" />

      {/* Interactive Magic Fireflies Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
    </div>
  );
}
