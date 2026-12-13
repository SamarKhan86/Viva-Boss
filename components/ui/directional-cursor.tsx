"use client";

import { useEffect, useRef } from "react";

const shortestArc = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Arrow cursor that turns to face the direction of travel. Ported from our transparents/Spendbay sites. */
export function DirectionalCursor({ color }: { color: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const stage = document.documentElement;

    const size = 48;
    const center = size / 2;
    const scale = window.devicePixelRatio || 1;
    canvas.width = canvas.height = Math.round(size * scale);
    ctx.scale(scale, scale);
    const shape = new Path2D("M 15 0 L -11 -13 Q -15 -15 -14 -10 L -10 -1 Q -9 0 -10 2 L -14 11 Q -15 15 -11 13 L 15 1 Q 17 0 15 0 Z");
    ctx.translate(center, center);
    ctx.fillStyle = color;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.fill(shape);
    ctx.stroke(shape);

    let pointerId: number | null = null;
    let x = 0, y = 0, targetX = 0, targetY = 0, originX = 0, originY = 0;
    let angle = -2.35, heading = angle, turnVelocity = 0;
    let pressed = false, zoom = 1, previous = 0, frame = 0;

    function wake() {
      if (!frame) {
        previous = 0;
        frame = requestAnimationFrame(render);
      }
    }

    function render(now: number) {
      const dt = previous ? Math.min(40, now - previous) : 16;
      previous = now;
      const follow = 1 - Math.exp(-dt / 17);
      x += (targetX - x) * follow;
      y += (targetY - y) * follow;
      const step = dt / 1000;
      const error = shortestArc(angle, heading);
      const decay = Math.exp(-16 * step);
      const impulse = turnVelocity - 16 * error;
      angle += error + (-error + impulse * step) * decay;
      turnVelocity = (turnVelocity - 16 * impulse * step) * decay;
      const targetZoom = pressed ? 0.88 : 1;
      zoom += (targetZoom - zoom) * (1 - Math.exp(-dt / 75));
      canvas!.style.transform = `translate3d(${x - center}px,${y - center}px,0) rotate(${angle}rad) scale(${zoom * 0.5})`;
      const settling =
        Math.hypot(x - targetX, y - targetY) > 0.1 || Math.abs(error) > 0.002 || Math.abs(turnVelocity) > 0.01 || Math.abs(zoom - targetZoom) > 0.002;
      frame = settling ? requestAnimationFrame(render) : 0;
    }

    function stop() {
      pointerId = null;
      pressed = false;
      zoom = 1;
      delete stage.dataset.directionalCursor;
      cancelAnimationFrame(frame);
      frame = 0;
    }

    function move(event: PointerEvent) {
      // Text fields and dialogs get the native cursor back.
      const target = event.target as Element | null;
      if (event.pointerType === "touch" || target?.closest?.('[role="dialog"], [role="listbox"], [role="menu"], input, textarea, select, [contenteditable]')) {
        stop();
        return;
      }
      if (pointerId === null) {
        pointerId = event.pointerId;
        x = targetX = originX = event.clientX;
        y = targetY = originY = event.clientY;
        turnVelocity = 0;
        stage.dataset.directionalCursor = "";
      }
      if (event.pointerId !== pointerId) return;
      targetX = event.clientX;
      targetY = event.clientY;
      const dx = targetX - originX, dy = targetY - originY;
      if (Math.hypot(dx, dy) >= 15) {
        const direction = Math.atan2(dy, dx);
        if (Math.abs(shortestArc(heading, direction)) >= Math.PI / 15) heading = direction;
        originX = targetX;
        originY = targetY;
      }
      wake();
    }

    const down = (e: PointerEvent) => {
      if (pointerId !== e.pointerId) return;
      pressed = true;
      wake();
    };
    const up = (e: PointerEvent) => {
      if (pointerId !== e.pointerId) return;
      pressed = false;
      wake();
    };

    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerleave", stop);
    stage.addEventListener("pointerdown", down);
    stage.addEventListener("pointercancel", stop);
    window.addEventListener("pointerup", up);
    window.addEventListener("blur", stop);
    return () => {
      stop();
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerleave", stop);
      stage.removeEventListener("pointerdown", down);
      stage.removeEventListener("pointercancel", stop);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("blur", stop);
    };
  }, [color]);

  return <canvas ref={canvasRef} aria-hidden className="directional-cursor" />;
}
