/**
 * SignaturePad.jsx
 * A canvas-based freehand drawing pad for e-signatures.
 * No external dependencies — uses HTML5 Canvas + pointer events.
 *
 * Props:
 *   canvasRef   - ref to the canvas element (parent captures it for toDataURL)
 *   onDraw      - optional callback called whenever the user finishes a stroke
 */
import React, { useEffect, useRef } from 'react';
import { Eraser } from 'lucide-react';

export default function SignaturePad({ canvasRef, onDraw }) {
  const drawing = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef?.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = '#0f2846';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return {
        x: (clientX - rect.left) * (canvas.width / rect.width),
        y: (clientY - rect.top) * (canvas.height / rect.height),
      };
    }

    function onStart(e) {
      e.preventDefault();
      drawing.current = true;
      const pos = getPos(e);
      lastPos.current = pos;
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
    }

    function onMove(e) {
      e.preventDefault();
      if (!drawing.current) return;
      const pos = getPos(e);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
      lastPos.current = pos;
    }

    function onEnd(e) {
      e.preventDefault();
      drawing.current = false;
      onDraw?.();
    }

    canvas.addEventListener('mousedown', onStart);
    canvas.addEventListener('mousemove', onMove);
    canvas.addEventListener('mouseup', onEnd);
    canvas.addEventListener('mouseleave', onEnd);
    canvas.addEventListener('touchstart', onStart, { passive: false });
    canvas.addEventListener('touchmove', onMove, { passive: false });
    canvas.addEventListener('touchend', onEnd, { passive: false });

    return () => {
      canvas.removeEventListener('mousedown', onStart);
      canvas.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('mouseup', onEnd);
      canvas.removeEventListener('mouseleave', onEnd);
      canvas.removeEventListener('touchstart', onStart);
      canvas.removeEventListener('touchmove', onMove);
      canvas.removeEventListener('touchend', onEnd);
    };
  }, [canvasRef, onDraw]);

  function clearCanvas() {
    const canvas = canvasRef?.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    onDraw?.();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400">
          E-Signature <span className="text-rose-400">*</span>
        </label>
        <button
          type="button"
          onClick={clearCanvas}
          className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-500 hover:bg-slate-50 transition"
        >
          <Eraser className="h-3 w-3" />
          Clear
        </button>
      </div>
      <div className="relative rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={480}
          height={100}
          className="w-full touch-none cursor-crosshair"
          style={{ display: 'block' }}
        />
        <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] text-slate-300 select-none" style={{ opacity: 0 }} aria-hidden>
          Sign here
        </p>
      </div>
      <p className="mt-1 text-[10px] text-slate-400">Draw your signature above using mouse or touch</p>
    </div>
  );
}
