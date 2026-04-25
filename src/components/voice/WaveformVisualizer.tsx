import { useEffect, useRef } from "react";

interface Props {
  analyser: AnalyserNode | null;
  state: "idle" | "listening" | "reviewing" | "thinking" | "speaking";
}

export function WaveformVisualizer({ analyser, state }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);
  const phaseRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth * dpr;
      const h = canvas.clientHeight * dpr;
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      ctx.clearRect(0, 0, w, h);

      const color =
        state === "listening" ? "#10B981" : state === "speaking" ? "#7C3AED" : "#94A3B8";
      ctx.lineWidth = 2 * dpr;
      ctx.strokeStyle = color;
      ctx.fillStyle = color + "33";
      ctx.beginPath();

      if (analyser && state === "listening") {
        const buf = new Uint8Array(analyser.fftSize);
        analyser.getByteTimeDomainData(buf);
        const slice = w / buf.length;
        let x = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = (buf[i] - 128) / 128;
          const y = h / 2 + v * (h / 2) * 0.8;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          x += slice;
        }
      } else {
        // synthetic pulse (idle / speaking / thinking)
        phaseRef.current += state === "speaking" ? 0.18 : state === "thinking" ? 0.1 : 0.05;
        const amp = state === "idle" ? 6 : state === "thinking" ? 14 : 28;
        for (let x = 0; x <= w; x += 2 * dpr) {
          const t = (x / w) * Math.PI * 4 + phaseRef.current;
          const y = h / 2 + Math.sin(t) * amp * dpr;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
      rafRef.current = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [analyser, state]);

  return <canvas ref={canvasRef} className="w-full h-24" />;
}
