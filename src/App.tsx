/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import FloatingClock from './components/FloatingClock';
import SirenLayer from './components/SirenLayer';

interface StrengthItem {
  title: string;
  description: string;
}

interface ProfileState {
  photoDataUrl: string | null;
  oneLinerTitle: string;
  oneLinerSub: string;
  strengths: [StrengthItem, StrengthItem, StrengthItem];
  wishText: string;
}

const PREVIOUS_STORAGE_KEY = 'inyoung_intro_profile_v1';
const STORAGE_KEY = 'inyoung_intro_profile_v2';

const DEFAULT_PROFILE: ProfileState = {
  photoDataUrl: null,
  oneLinerTitle: '배우는 즐거움, 함께하는 성장!',
  oneLinerSub:
    '새로운 배움을 두려워하지 않고, 아이들과 함께 성장하는 사람이 되겠습니다.',
  strengths: [
    {
      title: '상대방의 이야기를 잘 들어주기',
      description: '상대방의 이야기를 먼저 듣고, 입장에서 생각하며 소통하려고 합니다.',
    },
    {
      title: '맡은 일 책임감 있게 해내기',
      description: '한번 맡은 일은 쉽게 포기하지 않고 끝까지 마무리하려고 노력합니다.',
    },
    {
      title: '꼼꼼하게 살피고 챙기기',
      description: '주변 상황을 잘 살피고, 놓치는 부분이 없도록 하나씩 확인하는 편입니다.',
    },
  ],
  wishText:
    '아이들에게 다양한 배움의 기회를 만들어 주는 방과후 코디네이터가 되고 싶습니다. 아이들이 안전하고 즐겁게 방과후 활동에 참여할 수 있도록 돕고, 선생님과 학교가 원활하게 소통할 수 있도록 힘을 보태고 싶습니다.',
};

function isValidStrengthItem(item: unknown): item is StrengthItem {
  return (
    typeof item === 'object' &&
    item !== null &&
    typeof (item as StrengthItem).title === 'string' &&
    typeof (item as StrengthItem).description === 'string'
  );
}

function loadInitialProfile(): ProfileState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProfileState>;
      const strengths: [StrengthItem, StrengthItem, StrengthItem] = [
        isValidStrengthItem(parsed.strengths?.[0])
          ? parsed.strengths[0]
          : DEFAULT_PROFILE.strengths[0],
        isValidStrengthItem(parsed.strengths?.[1])
          ? parsed.strengths[1]
          : DEFAULT_PROFILE.strengths[1],
        isValidStrengthItem(parsed.strengths?.[2])
          ? parsed.strengths[2]
          : DEFAULT_PROFILE.strengths[2],
      ];

      return {
        photoDataUrl: typeof parsed.photoDataUrl === 'string' ? parsed.photoDataUrl : null,
        oneLinerTitle:
          typeof parsed.oneLinerTitle === 'string'
            ? parsed.oneLinerTitle
            : DEFAULT_PROFILE.oneLinerTitle,
        oneLinerSub:
          typeof parsed.oneLinerSub === 'string'
            ? parsed.oneLinerSub
            : DEFAULT_PROFILE.oneLinerSub,
        strengths,
        wishText:
          typeof parsed.wishText === 'string'
            ? parsed.wishText
            : DEFAULT_PROFILE.wishText,
      };
    }

    // 이전 버전에서 올린 사진이 있다면 그대로 이어받습니다.
    const prevRaw = localStorage.getItem(PREVIOUS_STORAGE_KEY);
    if (prevRaw) {
      const prevParsed = JSON.parse(prevRaw) as { photoDataUrl?: unknown };
      if (typeof prevParsed.photoDataUrl === 'string') {
        return {
          ...DEFAULT_PROFILE,
          photoDataUrl: prevParsed.photoDataUrl,
        };
      }
    }
  } catch {
    return DEFAULT_PROFILE;
  }

  return DEFAULT_PROFILE;
}

function resizeImageToDataUrl(file: File, maxDimension = 720): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('파일을 읽지 못했습니다.'));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('이미지 형식이 올바르지 않습니다.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('이미지를 불러오지 못했습니다.'));
      img.onload = () => {
        const { width, height } = img;
        const scale = Math.min(1, maxDimension / Math.max(width, height));
        const targetWidth = Math.max(1, Math.round(width * scale));
        const targetHeight = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

interface AutoResizeTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  value: string;
}

function AutoResizeTextarea({ value, className = '', ...props }: AutoResizeTextareaProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  const adjustHeight = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, []);

  useLayoutEffect(() => {
    adjustHeight();
  }, [value, adjustHeight]);

  useEffect(() => {
    window.addEventListener('resize', adjustHeight);
    return () => window.removeEventListener('resize', adjustHeight);
  }, [adjustHeight]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      className={`resize-none overflow-hidden ${className}`}
      {...props}
    />
  );
}

export default function App() {
  const [profile, setProfile] = useState<ProfileState>(loadInitialProfile);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [bgImageFailed, setBgImageFailed] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // 저장 공간 한도를 초과해도 화면 동작은 유지합니다.
    }
  }, [profile]);

  const handlePhotoFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('이미지 파일만 올릴 수 있어요.');
      return;
    }

    try {
      setPhotoError(null);
      const dataUrl = await resizeImageToDataUrl(file);
      setProfile((prev) => ({ ...prev, photoDataUrl: dataUrl }));
    } catch {
      setPhotoError('사진을 불러오는 중 문제가 생겼어요. 다른 사진을 선택해 주세요.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    void handlePhotoFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setIsDraggingPhoto(false);
    const file = e.dataTransfer.files?.[0];
    void handlePhotoFile(file);
  };

  const openPhotoPicker = () => {
    fileInputRef.current?.click();
  };

  const clearPhoto = () => {
    setPhotoError(null);
    setProfile((prev) => ({ ...prev, photoDataUrl: null }));
  };

  const updateStrength = (
    index: 0 | 1 | 2,
    field: keyof StrengthItem,
    value: string
  ) => {
    setProfile((prev) => {
      const nextStrengths: [StrengthItem, StrengthItem, StrengthItem] = [
        { ...prev.strengths[0] },
        { ...prev.strengths[1] },
        { ...prev.strengths[2] },
      ];
      nextStrengths[index][field] = value;
      return { ...prev, strengths: nextStrengths };
    });
  };

  const handleResetAll = () => {
    setProfile(DEFAULT_PROFILE);
    setPhotoError(null);
    setConfirmReset(false);
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(PREVIOUS_STORAGE_KEY);
    } catch {
      // 무시
    }
  };

  const hasCustomChanges =
    profile.photoDataUrl !== null ||
    profile.oneLinerTitle !== DEFAULT_PROFILE.oneLinerTitle ||
    profile.oneLinerSub !== DEFAULT_PROFILE.oneLinerSub ||
    profile.wishText !== DEFAULT_PROFILE.wishText ||
    profile.strengths.some(
      (item, idx) =>
        item.title !== DEFAULT_PROFILE.strengths[idx].title ||
        item.description !== DEFAULT_PROFILE.strengths[idx].description
    );

  return (
    <div className="relative min-h-screen text-slate-900">
      {/* 배경 이미지 레이어: 사용자가 첨부한 배경화면 */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-br from-sky-50 via-white to-emerald-50/60"
      >
        {!bgImageFailed && (
          <img
            src="./assets/aistudio/4bdca906a520689e14a45007951472b6_thumb_w400_16991d82.webp"
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBgImageFailed(true)}
            className="h-full w-full object-cover object-bottom-right sm:object-center"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-white/62 via-white/46 to-white/54" />
      </div>

      {/* 떠 있는 시계 레이어 (원하는 위치로 자유롭게 이동 가능) */}
      <FloatingClock />

      {/* 먼작귀 세이렌 캐릭터 레이어 (부드럽게 헤엄치며 움직임) */}
      <SirenLayer />

      <main className="relative z-10 mx-auto max-w-[1060px] px-6 pt-28 pb-40 sm:px-10 sm:pt-28 sm:pb-40 lg:px-12 lg:pt-32 lg:pb-36">
        {/* 맨 위: 동그란 빈 사진 칸 + 이름 + 나를 표현하는 한마디 */}
        <section
          aria-labelledby="profile-name"
          className="flex flex-col items-center gap-10 py-14 sm:py-20 md:flex-row md:items-center md:gap-14 md:py-24"
        >
          {/* 동그란 사진 자리 (초기에는 빈 칸) */}
          <div className="flex shrink-0 flex-col items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="sr-only"
              aria-label="프로필 사진 파일 선택"
            />

            <button
              type="button"
              onClick={openPhotoPicker}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingPhoto(true);
              }}
              onDragLeave={() => setIsDraggingPhoto(false)}
              onDrop={handleDrop}
              aria-label={
                profile.photoDataUrl
                  ? '프로필 사진 바꾸기'
                  : '동그란 빈 칸을 눌러 사진 첨부하기'
              }
              className={`clay-photo group relative flex h-44 w-44 items-center justify-center overflow-hidden rounded-full p-3 transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-600/35 sm:h-52 sm:w-52 ${
                isDraggingPhoto ? 'scale-[1.02] ring-4 ring-sky-500/40' : ''
              }`}
            >
              {profile.photoDataUrl ? (
                <img
                  src={profile.photoDataUrl}
                  alt="인영짱 프로필 사진"
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                <span className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-full border-2 border-dashed border-slate-300/90 px-4 text-center transition-colors duration-200 group-hover:border-sky-500">
                  <Camera
                    className="h-9 w-9 text-slate-400 transition-colors duration-200 group-hover:text-sky-700"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="text-lg font-bold text-slate-700 group-hover:text-sky-800">
                    사진 첨부
                  </span>
                  <span className="text-sm font-medium text-slate-500">
                    눌러서 사진 넣기
                  </span>
                </span>
              )}
            </button>

            {profile.photoDataUrl && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={openPhotoPicker}
                  className="clay-btn inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 text-sm font-bold text-slate-800 transition-all duration-150 hover:text-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>사진 바꾸기</span>
                </button>
                <button
                  type="button"
                  onClick={clearPhoto}
                  className="clay-btn inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 text-sm font-bold text-slate-800 transition-all duration-150 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>비우기</span>
                </button>
              </div>
            )}

            {photoError && (
              <p role="alert" className="text-sm font-medium text-rose-700">
                {photoError}
              </p>
            )}
          </div>

          {/* 이름과 나를 표현하는 한마디 */}
          <div className="w-full flex-1 text-center md:text-left">
            <h1
              id="profile-name"
              className="font-display text-5xl font-bold tracking-tight text-slate-900 sm:text-6xl lg:text-7xl"
              style={{ textWrap: 'balance' }}
            >
              인영짱
            </h1>

            <div className="mt-6 sm:mt-8">
              <p className="mb-2 text-base font-bold text-sky-800 sm:text-lg">
                나를 표현하는 한마디
              </p>

              <label htmlFor="one-liner-title" className="sr-only">
                나를 표현하는 한마디 제목
              </label>
              <AutoResizeTextarea
                id="one-liner-title"
                value={profile.oneLinerTitle}
                onChange={(e) =>
                  setProfile((prev) => ({ ...prev, oneLinerTitle: e.target.value }))
                }
                placeholder="나를 표현하는 한마디를 적어보세요"
                className="font-display w-full bg-transparent text-center text-2xl font-bold leading-snug text-slate-900 placeholder:text-slate-500 focus:outline-none focus-visible:underline focus-visible:decoration-sky-600 focus-visible:underline-offset-8 sm:text-3xl md:text-left"
              />

              <label htmlFor="one-liner-sub" className="sr-only">
                나를 표현하는 한마디 설명
              </label>
              <AutoResizeTextarea
                id="one-liner-sub"
                value={profile.oneLinerSub}
                onChange={(e) =>
                  setProfile((prev) => ({ ...prev, oneLinerSub: e.target.value }))
                }
                placeholder="함께 전하고 싶은 문장을 적어보세요"
                className="mt-2 w-full bg-transparent text-center text-lg font-medium leading-relaxed text-slate-800 placeholder:text-slate-500 focus:outline-none focus-visible:underline focus-visible:decoration-sky-600 focus-visible:underline-offset-4 sm:text-xl md:text-left"
              />
            </div>
          </div>
        </section>

        {/* 가운데: 잘하는 일 3가지 (카드 3개) */}
        <section aria-labelledby="strengths-heading" className="py-14 md:py-20">
          <div className="mb-10 flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
            <h2
              id="strengths-heading"
              className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl"
            >
              잘하는 일 3가지
            </h2>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-8 md:grid-cols-3 lg:gap-10">
            {([0, 1, 2] as const).map((index) => {
              const cardNumber = `0${index + 1}`;
              const item = profile.strengths[index];
              const cardStyles = [
                'clay-card-sky',
                'clay-card-mint',
                'clay-card-warm',
              ][index];
              const tileStyles = [
                'clay-tile-sky',
                'clay-tile-mint',
                'clay-tile-warm',
              ][index];

              return (
                <article
                  key={cardNumber}
                  className={`${cardStyles} flex h-full flex-col justify-between p-8 transition-transform duration-200 hover:-translate-y-1 focus-within:ring-4 focus-within:ring-sky-600/20 sm:p-9`}
                >
                  <div>
                    <span
                      className={`${tileStyles} font-display mb-5 inline-flex h-12 w-12 items-center justify-center text-lg font-bold tabular-nums text-white`}
                    >
                      {cardNumber}
                    </span>

                    <label htmlFor={`strength-title-${index}`} className="sr-only">
                      {index + 1}번째 잘하는 일 제목
                    </label>
                    <AutoResizeTextarea
                      id={`strength-title-${index}`}
                      value={item.title}
                      onChange={(e) => updateStrength(index, 'title', e.target.value)}
                      placeholder="잘하는 일을 적어보세요"
                      className="font-display w-full bg-transparent text-2xl font-bold leading-snug text-slate-900 placeholder:font-medium placeholder:text-slate-500 focus:outline-none"
                    />

                    <label htmlFor={`strength-desc-${index}`} className="sr-only">
                      {index + 1}번째 잘하는 일 설명
                    </label>
                    <AutoResizeTextarea
                      id={`strength-desc-${index}`}
                      value={item.description}
                      onChange={(e) =>
                        updateStrength(index, 'description', e.target.value)
                      }
                      placeholder="자세한 내용을 적어보세요"
                      className="mt-4 w-full bg-transparent text-lg font-normal leading-relaxed text-slate-700 placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 아래: 하고 싶은 일 */}
        <section
          aria-labelledby="wishes-heading"
          className="pt-14 pb-8 md:pt-20 md:pb-12"
        >
          <div className="mb-10">
            <h2
              id="wishes-heading"
              className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl"
            >
              하고 싶은 일
            </h2>
          </div>

          <div className="clay-card-dream p-8 transition-transform duration-200 hover:-translate-y-0.5 focus-within:ring-4 focus-within:ring-sky-600/20 sm:p-11">
            <label htmlFor="wish-text-input" className="sr-only">
              하고 싶은 일
            </label>
            <AutoResizeTextarea
              id="wish-text-input"
              value={profile.wishText}
              onChange={(e) =>
                setProfile((prev) => ({ ...prev, wishText: e.target.value }))
              }
              placeholder="앞으로 하고 싶은 일을 적어보세요"
              className="w-full bg-transparent text-xl font-medium leading-[1.85] text-slate-900 placeholder:text-slate-500 focus:outline-none sm:text-2xl"
            />
          </div>
        </section>

        {/* 하단 정리 */}
        <footer className="mt-14 flex flex-col items-center justify-between gap-4 pt-6 text-sm text-slate-700 sm:flex-row">
          <p className="font-semibold">인영짱의 한 장 소개 페이지</p>

          {hasCustomChanges && (
            <div className="flex items-center gap-3">
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="clay-btn inline-flex min-h-[44px] items-center gap-1.5 px-5 py-2 font-bold text-slate-800 transition-all duration-150 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>처음 상태로 되돌리기</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-800">
                    고친 내용을 모두 되돌릴까요?
                  </span>
                  <button
                    type="button"
                    onClick={handleResetAll}
                    className="clay-btn-primary min-h-[44px] px-5 py-2 font-bold text-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
                  >
                    되돌리기
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="clay-btn min-h-[44px] px-5 py-2 font-bold text-slate-800 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                  >
                    취소
                  </button>
                </div>
              )}
            </div>
          )}
        </footer>
      </main>
    </div>
  );
}
