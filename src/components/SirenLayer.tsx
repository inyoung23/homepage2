import React, { useEffect, useRef, useState } from 'react';

interface FreeSwimState {
  x: number;
  y: number;
  tiltDeg: number;
  facingLeft: boolean;
}

const SAFE_MARGIN = 16;

export default function SirenLayer() {
  const [swim, setSwim] = useState<FreeSwimState>(() => ({
    x: typeof window !== 'undefined' ? Math.max(24, window.innerWidth * 0.18) : 160,
    y: typeof window !== 'undefined' ? Math.max(120, window.innerHeight * 0.25) : 180,
    tiltDeg: 0,
    facingLeft: false,
  }));
  const [hopBoost, setHopBoost] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [showSpeechBubble, setShowSpeechBubble] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const spriteRef = useRef<HTMLButtonElement | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const wasDraggedRef = useRef(false);

  const simRef = useRef({
    x: typeof window !== 'undefined' ? Math.max(24, window.innerWidth * 0.18) : 160,
    y: typeof window !== 'undefined' ? Math.max(120, window.innerHeight * 0.25) : 180,
    vx: 1.35,
    vy: 0.75,
    phase: 0,
    facingLeft: false,
    dragging: false,
    startX: 0,
    startY: 0,
    offsetX: 0,
    offsetY: 0,
  });

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let frameId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(40, now - lastTime) / 16.667;
      lastTime = now;

      const s = simRef.current;
      const el = spriteRef.current;
      const spriteWidth = el ? el.offsetWidth : 124;
      const spriteHeight = el ? el.offsetHeight : 132;

      const maxX = Math.max(SAFE_MARGIN + 20, window.innerWidth - spriteWidth - SAFE_MARGIN);
      const maxY = Math.max(SAFE_MARGIN + 20, window.innerHeight - spriteHeight - SAFE_MARGIN);

      if (!s.dragging) {
        s.phase += 0.025 * dt;

        // 부드러운 곡선 유영: 미세하게 방향을 틀며 화면 전체를 자유롭게 헤엄침
        const steerAngle = Math.sin(s.phase * 0.45) * 0.014 * dt;
        const cosA = Math.cos(steerAngle);
        const sinA = Math.sin(steerAngle);
        const nextVx = s.vx * cosA - s.vy * sinA;
        const nextVy = s.vx * sinA + s.vy * cosA;
        s.vx = nextVx;
        s.vy = nextVy;

        // 일정한 유영 속도 유지
        const speed = Math.hypot(s.vx, s.vy) || 1;
        const targetSpeed = 1.55;
        s.vx = (s.vx / speed) * targetSpeed;
        s.vy = (s.vy / speed) * targetSpeed;

        s.x += s.vx * dt;
        s.y += s.vy * dt;

        if (s.x >= maxX) {
          s.x = maxX;
          s.vx = -Math.abs(s.vx);
        } else if (s.x <= SAFE_MARGIN) {
          s.x = SAFE_MARGIN;
          s.vx = Math.abs(s.vx);
        }

        if (s.y >= maxY) {
          s.y = maxY;
          s.vy = -Math.abs(s.vy);
        } else if (s.y <= SAFE_MARGIN) {
          s.y = SAFE_MARGIN;
          s.vy = Math.abs(s.vy);
        }

        if (Math.abs(s.vx) > 0.15) {
          s.facingLeft = s.vx < 0;
        }
      }

      const bobTilt = Math.sin(s.phase * 1.6) * 6;
      setSwim({
        x: s.x,
        y: s.y,
        tiltDeg: bobTilt,
        facingLeft: s.facingLeft,
      });

      frameId = window.requestAnimationFrame(tick);
    };

    const handleResize = () => {
      const s = simRef.current;
      const el = spriteRef.current;
      const spriteWidth = el ? el.offsetWidth : 124;
      const spriteHeight = el ? el.offsetHeight : 132;
      const maxX = Math.max(SAFE_MARGIN, window.innerWidth - spriteWidth - SAFE_MARGIN);
      const maxY = Math.max(SAFE_MARGIN, window.innerHeight - spriteHeight - SAFE_MARGIN);
      s.x = Math.min(Math.max(SAFE_MARGIN, s.x), maxX);
      s.y = Math.min(Math.max(SAFE_MARGIN, s.y), maxY);
    };

    window.addEventListener('resize', handleResize);
    frameId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const el = spriteRef.current;
    if (!el) return;

    el.setPointerCapture(e.pointerId);
    const s = simRef.current;
    s.dragging = true;
    s.startX = e.clientX;
    s.startY = e.clientY;
    s.offsetX = e.clientX - s.x;
    s.offsetY = e.clientY - s.y;
    wasDraggedRef.current = false;
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const s = simRef.current;
    if (!s.dragging) return;
    const el = spriteRef.current;
    if (!el) return;

    if (Math.hypot(e.clientX - s.startX, e.clientY - s.startY) > 8) {
      wasDraggedRef.current = true;
    }

    const nextX = e.clientX - s.offsetX;
    const nextY = e.clientY - s.offsetY;

    const maxX = Math.max(SAFE_MARGIN, window.innerWidth - el.offsetWidth - SAFE_MARGIN);
    const maxY = Math.max(SAFE_MARGIN, window.innerHeight - el.offsetHeight - SAFE_MARGIN);

    const clampedX = Math.min(Math.max(SAFE_MARGIN, nextX), maxX);
    const clampedY = Math.min(Math.max(SAFE_MARGIN, nextY), maxY);

    if (Math.abs(clampedX - s.x) > 0.5) {
      s.facingLeft = clampedX < s.x;
    }
    s.x = clampedX;
    s.y = clampedY;

    setSwim((prev) => ({
      ...prev,
      x: clampedX,
      y: clampedY,
      facingLeft: s.facingLeft,
    }));
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    const s = simRef.current;
    if (!s.dragging) return;
    const el = spriteRef.current;
    if (el && el.hasPointerCapture(e.pointerId)) {
      el.releasePointerCapture(e.pointerId);
    }
    s.dragging = false;
    setIsDragging(false);
  };

  const handleToggleSpeechBubble = () => {
    if (wasDraggedRef.current) {
      wasDraggedRef.current = false;
      return;
    }

    setShowSpeechBubble((prev) => !prev);

    const s = simRef.current;
    const randomAngle = Math.random() * Math.PI * 2;
    s.vx = Math.cos(randomAngle) * 1.55;
    s.vy = Math.sin(randomAngle) * 1.55;
    s.facingLeft = s.vx < 0;
    setHopBoost(true);
    window.setTimeout(() => setHopBoost(false), 360);
  };

  if (imageFailed) {
    return null;
  }

  // 말풍선이 캐릭터나 화면 경계를 벗어나지 않도록 위치 계산
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const spriteWidth = spriteRef.current?.offsetWidth ?? 128;
  const spriteHeight = spriteRef.current?.offsetHeight ?? 136;
  const bubbleWidth = bubbleRef.current?.offsetWidth ?? 264;
  const bubbleHeight = bubbleRef.current?.offsetHeight ?? 108;

  const placeBelow = swim.y < bubbleHeight + 28;
  const bubbleY = placeBelow
    ? swim.y + spriteHeight + 12
    : swim.y - bubbleHeight - 12;
  const bubbleX = Math.min(
    Math.max(12, swim.x + spriteWidth / 2 - bubbleWidth / 2),
    Math.max(12, vw - bubbleWidth - 12)
  );
  const tailOffsetX = Math.min(
    Math.max(24, swim.x + spriteWidth / 2 - bubbleX - 8),
    bubbleWidth - 36
  );

  return (
    <div
      aria-hidden="false"
      className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
    >
      {showSpeechBubble && (
        <div
          ref={bubbleRef}
          id="siren-speech-bubble"
          role="status"
          aria-live="polite"
          style={{
            transform: `translate3d(${bubbleX}px, ${bubbleY}px, 0)`,
          }}
          className="pointer-events-none absolute top-0 left-0 z-30"
        >
          <div className="animate-siren-bubble relative w-[256px] rounded-2xl border border-rose-100 bg-white/95 px-4 py-3.5 text-center shadow-[0_14px_30px_-8px_rgba(74,59,50,0.18)] backdrop-blur-md sm:w-[276px]">
            <p className="text-[15px] font-bold leading-relaxed text-slate-800 sm:text-base">
              안녕! 반가워 ♡
              <br />
              내 홈페이지에 놀러 와줘서 고마워!
              <br />
              오늘도 즐거운 하루 보내!
            </p>
            <span
              aria-hidden="true"
              style={{ left: `${tailOffsetX}px` }}
              className={`absolute h-3.5 w-3.5 rotate-45 bg-white/95 ${
                placeBelow
                  ? '-top-2 border-t border-l border-rose-100'
                  : '-bottom-2 border-r border-b border-rose-100'
              }`}
            />
          </div>
        </div>
      )}

      <button
        ref={spriteRef}
        type="button"
        onClick={handleToggleSpeechBubble}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        aria-expanded={showSpeechBubble}
        aria-controls="siren-speech-bubble"
        aria-label="세이렌 캐릭터, 누르면 인사 말풍선이 열리거나 닫혀요"
        style={{
          transform: `translate3d(${swim.x}px, ${swim.y}px, 0)`,
        }}
        className={`group pointer-events-auto absolute top-0 left-0 touch-none select-none rounded-full p-1 transition-[filter] duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-400/50 ${
          isDragging ? 'cursor-grabbing' : 'cursor-pointer'
        }`}
      >
        <div
          className={`relative transition-transform duration-200 group-hover:scale-105 ${
            hopBoost ? '-translate-y-4 scale-105' : 'translate-y-0 scale-100'
          }`}
        >
          <span
            aria-hidden="true"
            className="animate-siren-note-1 pointer-events-none absolute -top-3 left-2 text-base font-bold text-rose-600 drop-shadow-xs"
          >
            ♪
          </span>
          <span
            aria-hidden="true"
            className="animate-siren-note-2 pointer-events-none absolute top-2 -left-2 text-sm font-bold text-sky-700 drop-shadow-xs"
          >
            ♫
          </span>

          <img
            src="./assets/siren_character.png"
            alt="세이렌 캐릭터"
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setImageFailed(true)}
            style={{
              transform: `scaleX(${swim.facingLeft ? -1 : 1}) rotate(${swim.tiltDeg.toFixed(2)}deg)`,
            }}
            className="h-28 w-auto select-none drop-shadow-[0_12px_18px_rgba(74,59,50,0.18)] transition-[filter] duration-200 group-hover:drop-shadow-[0_16px_24px_rgba(244,114,182,0.34)] sm:h-32"
          />
        </div>
      </button>
    </div>
  );
}
