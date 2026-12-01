import { useCallback, useEffect, useId, useRef, useState } from "react";
import { getYeonhwaVideo } from "../lib/yeonhwaVideos.js";

/**
 * 연화 선생 안내 영상 — 버튼으로만 열고, 열릴 때 src를 연결(지연 로딩).
 * 재생·일시정지·음량·닫기 제공. 파일 없거나 오류여도 페이지 이용은 유지.
 */
export default function YeonhwaGuideVideo({ videoId, className = "" }) {
  const meta = getYeonhwaVideo(videoId);
  const titleId = useId();
  const videoRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [activeSrc, setActiveSrc] = useState("");
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [error, setError] = useState("");

  const close = useCallback(() => {
    const el = videoRef.current;
    if (el) {
      try {
        el.pause();
        el.removeAttribute("src");
        el.load();
      } catch {
        /* ignore */
      }
    }
    setPlaying(false);
    setActiveSrc("");
    setError("");
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, close]);

  useEffect(() => {
    const el = videoRef.current;
    if (!open || !el || !activeSrc) return;
    el.volume = volume;
    const play = el.play();
    if (play && typeof play.catch === "function") {
      play.catch(() => {
        setPlaying(false);
        setError("자동 재생이 막혔습니다. 재생 버튼을 눌러 주세요.");
      });
    }
  }, [open, activeSrc, volume]);

  if (!meta) return null;

  function openPlayer() {
    setError("");
    setActiveSrc(meta.src);
    setOpen(true);
  }

  function togglePlay() {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play()
        .then(() => setPlaying(true))
        .catch(() => setError("재생할 수 없습니다. 잠시 후 다시 시도해 주세요."));
    } else {
      el.pause();
      setPlaying(false);
    }
  }

  function onVolume(event) {
    const next = Number(event.target.value);
    setVolume(next);
    if (videoRef.current) videoRef.current.volume = next;
  }

  return (
    <div className={`min-w-0 ${className}`}>
      <button
        type="button"
        onClick={openPlayer}
        className="touch-target inline-flex items-center gap-2 rounded-full border border-gold/45 bg-gold/10 px-4 py-2 text-xs text-gold transition hover:border-gold hover:bg-gold/15 sm:text-sm"
        aria-haspopup="dialog"
      >
        <span aria-hidden="true" className="inline-block h-2 w-2 rounded-full bg-gold" />
        {meta.buttonLabel}
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-night/80 p-3 backdrop-blur-sm sm:items-center sm:p-6"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="flex max-h-[min(92svh,920px)] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-gold/35 bg-ink shadow-2xl shadow-black/50"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <p className="text-[10px] tracking-[0.22em] text-gold/80">YEONHWA GUIDE</p>
                <h3 id={titleId} className="mt-1 break-words-tight font-serif text-lg text-cream sm:text-xl">
                  {meta.title}
                </h3>
                <p className="mt-1 text-xs leading-5 text-mist sm:text-sm">{meta.blurb}</p>
              </div>
              <button
                type="button"
                onClick={close}
                className="touch-target shrink-0 rounded-full border border-white/20 px-3 py-1.5 text-xs text-mist hover:border-gold hover:text-gold"
              >
                닫기
              </button>
            </div>

            <div className="min-h-0 flex-1 bg-night/60 p-3 sm:p-4">
              <div className="relative mx-auto aspect-video w-full max-h-[min(56svh,520px)] overflow-hidden rounded-2xl border border-gold/20 bg-black">
                {activeSrc ? (
                  <video
                    ref={videoRef}
                    className="h-full w-full object-contain"
                    playsInline
                    preload="metadata"
                    controls={false}
                    src={activeSrc}
                    onPlay={() => setPlaying(true)}
                    onPause={() => setPlaying(false)}
                    onEnded={() => setPlaying(false)}
                    onError={() => {
                      setPlaying(false);
                      setError("영상을 불러오지 못했습니다. 파일 위치를 확인한 뒤 다시 시도해 주세요.");
                    }}
                  />
                ) : null}
              </div>
              {error ? (
                <p className="mt-3 rounded-xl border border-rose/30 bg-rose/10 px-3 py-2 text-sm text-rose" role="status">
                  {error}
                </p>
              ) : (
                <p className="mt-3 text-xs leading-5 text-mist/90 sm:text-sm">
                  연화 선생의 안내를 통해 천기노트를 더욱 쉽고 편리하게 이용해 보세요.
                </p>
              )}
              <p className="mt-2 text-[10px] leading-4 text-mist/55 sm:text-[11px]">
                연화 선생은 천기노트의 가상 안내 캐릭터입니다.
              </p>
            </div>

            <div className="flex flex-col gap-3 border-t border-white/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="touch-target rounded-full bg-gold px-4 py-2 text-sm font-medium text-night"
                >
                  {playing ? "일시정지" : "재생"}
                </button>
                <button
                  type="button"
                  onClick={close}
                  className="touch-target rounded-full border border-gold/40 px-4 py-2 text-sm text-gold"
                >
                  닫기
                </button>
              </div>
              <label className="flex min-w-0 flex-1 items-center gap-3 text-xs text-mist sm:max-w-xs sm:justify-end">
                <span className="shrink-0">음량</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={volume}
                  onChange={onVolume}
                  className="h-2 w-full accent-[var(--color-gold)]"
                  aria-label="음량 조절"
                />
              </label>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
