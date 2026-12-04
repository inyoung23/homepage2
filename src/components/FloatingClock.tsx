import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Move } from 'lucide-react';

interface Position {
  x: number;
  y: number;
}

const CLOCK_STORAGE_KEY = 'inyoung_clock_position_v1';
const SAFE_MARGIN = 12;

const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'] as const;

function loadSavedPosition(): Position | null {
  try {
    const raw = localStorage.getItem(CLOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Position>;
    if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
      return { x: parsed.x, y: parsed.y };
    }
    return null;
  } catch {
    return null;
  }
}

function clampPosition(pos: Position, width: number, height: number): Position {
  const maxX = Math.max(SAFE_MARGIN, window.innerWidth - width - SAFE_MARGIN);
  const maxY = Math.max(SAFE_MARGIN, window.innerHeight - height - SAFE_MARGIN);
  return {
    x: Math.min(Math.max(SAFE_MARGIN, pos.x), maxX),
    y: Math.min(Math.max(SAFE_MARGIN, pos.y), maxY),
  };
}

export default function FloatingClock() {
  const [now, setNow] = useState<Date>(() => new Date());
  const [position, setPosition] = useState<Position>(() => loadSavedPosition() ?? { x: 16, y: 16 });
  const [isReady, setIsReady] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const clockRef = useRef<HTMLDivElement | null>(null);
  const dragOffsetRef = useRef<{ offsetX: number; offsetY: number }>({
    offsetX: 0,
    offsetY: 0,
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const syncClampedPosition = useCallback((candidate?: Position) => {
    const el = clockRef.current;
    if (!el) return;
    const { offsetWidth, offsetHeight } = el;
    setPosition((prev) => clampPosition(candidate ?? prev, offsetWidth, offsetHeight));
  }, []);

  useLayoutEffect(() => {
    const el = clockRef.current;
    if (!el) return;
    const saved = loadSavedPosition();
    const initialPos =
      saved ?? {
        x: window.innerWidth - el.offsetWidth - 24,
        y: 20,
      };
    setPosition(clampPosition(initialPos, el.offsetWidth, el.offsetHeight));
    setIsReady(true);
  }, []);

  useEffect(() => {
    const handleResize = () => syncClampedPosition();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [syncClampedPosition]);

  useEffect(() => {
    if (!isReady) return;
    try {
      localStorage.setItem(CLOCK_STORAGE_KEY, JSON.stringify(position));
    } catch {
      // 저장 공간 오류 무시
    }
  }, [position, isReady]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const el = clockRef.current;
    if (!el) return;

    el.setPointerCapture(e.pointerId);
    dragOffsetRef.current = {
      offsetX: e.clientX - position.x,
      offsetY: e.clientY - position.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const el = clockRef.current;
    if (!el) return;

    const nextPos = {
      x: e.clientX - dragOffsetRef.current.offsetX,
      y: e.clientY - dragOffsetRef.current.offsetY,
    };
    setPosition(clampPosition(nextPos, el.offsetWidth, el.offsetHeight));
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const el = clockRef.current;
    if (el && el.hasPointerCapture(e.pointerId)) {
      el.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 32 : 12;
    let dx = 0;
    let dy = 0;

    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else return;

    e.preventDefault();
    const el = clockRef.current;
    if (!el) return;
    setPosition((prev) =>
      clampPosition({ x: prev.x + dx, y: prev.y + dy }, el.offsetWidth, el.offsetHeight)
    );
  };

  const month = now.getMonth() + 1;
  const date = now.getDate();
  const weekday = WEEKDAYS_KO[now.getDay()];

  const rawHours = now.getHours();
  const period = rawHours < 12 ? '오전' : '오후';
  const displayHour = String(rawHours % 12 === 0 ? 12 : rawHours % 12).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');

  return (
    <aside
      ref={clockRef}
      role="region"
      tabIndex={0}
      aria-label={`현재 시각 ${period} ${displayHour}시 ${minutes}분 ${seconds}초. 마우스로 끌거나 방향키로 위치를 움직일 수 있어요.`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onKeyDown={handleKeyDown}
      style={{
        transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
        opacity: isReady ? 1 : 0,
      }}
      className={`clay-clock fixed top-0 left-0 z-40 touch-none select-none px-5 py-3.5 transition-shadow duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-600/35 sm:px-6 sm:py-4 ${
        isDragging ? 'cursor-grabbing scale-[1.02]' : 'cursor-grab hover:scale-[1.01]'
      }`}
    >
      <div className="flex items-center justify-between gap-4">
        <p className="text-xs font-bold text-slate-600 sm:text-sm">
          {month}월 {date}일 ({weekday})
        </p>
        <span
          className="inline-flex items-center gap-1 text-xs font-semibold text-sky-800"
          aria-hidden="true"
        >
          <Move className="h-3.5 w-3.5" />
          <span>이동</span>
        </span>
      </div>

      <div className="mt-1 flex items-baseline gap-2">
        <span className="text-sm font-bold text-sky-800 sm:text-base">{period}</span>
        <span className="font-display text-2xl font-bold tracking-tight tabular-nums text-slate-900 sm:text-3xl">
          {displayHour}:{minutes}:{seconds}
        </span>
      </div>
    </aside>
  );
}
