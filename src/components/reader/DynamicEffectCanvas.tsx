import React, { useEffect, useRef } from 'react';
import { DynamicEffect } from '../../types';

export const DynamicEffectCanvas: React.FC<{ effect: DynamicEffect; isDark: boolean }> = ({ effect, isDark }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (effect === 'none') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const count = effect === 'rain' ? 75 : effect === 'meteors' ? 12 : 40;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: effect === 'snow' ? 1.5 + Math.random() * 2.5 : effect === 'leaves' ? 4 + Math.random() * 4 : 1.5,
      vx: effect === 'rain' ? -1.5 : effect === 'meteors' ? -6 - Math.random() * 4 : (Math.random() - 0.5) * 0.9,
      vy: effect === 'rain' ? 8 + Math.random() * 5 : effect === 'meteors' ? 4 + Math.random() * 3 : 0.7 + Math.random() * 1.4,
      angle: Math.random() * Math.PI * 2,
      opacity: 0.25 + Math.random() * 0.45,
    }));

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.angle += 0.02;

        if (p.y > canvas.height + 20) {
          p.y = -15;
          p.x = Math.random() * canvas.width;
        }
        if (p.x < -20) p.x = canvas.width + 15;
        if (p.x > canvas.width + 20) p.x = -15;

        ctx.save();
        ctx.globalAlpha = p.opacity;

        if (effect === 'snow') {
          ctx.fillStyle = isDark ? '#FFFFFF' : '#B8AFA0';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else if (effect === 'rain') {
          ctx.strokeStyle = isDark ? '#8AA4C8' : '#6B7E96';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 3, p.y + 14);
          ctx.stroke();
        } else if (effect === 'leaves') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = '#B14530';
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r, p.r * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (effect === 'meteors') {
          ctx.strokeStyle = isDark ? '#D2AA6B' : '#B14530';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + 28, p.y - 18);
          ctx.stroke();
        }
        ctx.restore();
      }
      animId = requestAnimationFrame(render);
    };

    render();
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [effect, isDark]);

  if (effect === 'none') return null;
  return <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none z-20" />;
};
