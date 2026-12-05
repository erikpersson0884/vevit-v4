import React, { useEffect, useRef } from "react";
import './SpaceBackground.css';

const SpaceBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    interface Star {
      x: number;
      y: number;
      radius: number;
      alpha: number;
      delta: number;
    }

    const STAR_COUNT = 150;
    let stars: Star[] = [];

    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      stars = Array.from({ length: STAR_COUNT }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        radius: Math.random() * 1.2 + 0.2,
        alpha: Math.random(),
        delta: Math.random() * 0.02,
      }));
    };

    let frameId: number;
    const drawStars = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      stars.forEach((star) => {
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${star.alpha})`;
        ctx.fill();

        star.alpha += star.delta;
        if (star.alpha > 1 || star.alpha < 0) {
          star.alpha = Math.max(0, Math.min(1, star.alpha));
          star.delta *= -1;
        }
      });
      frameId = requestAnimationFrame(drawStars);
    };

    handleResize();
    drawStars();

    window.addEventListener("resize", handleResize);
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return <canvas ref={canvasRef} className="space-background" aria-hidden="true" />;
};

export default SpaceBackground;
