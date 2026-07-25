import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "../api";

function formatTime(seconds) {
  if (!seconds || isNaN(seconds)) return "00:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
}

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export default function Player() {
  const { id } = useParams();
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const progressRef = useRef(null);
  const hideTimerRef = useRef(null);

  const [links, setLinks] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [status, setStatus] = useState({ liked: false, favorited: false, conquered: false });
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(() => {
    const v = localStorage.getItem("player_volume");
    return v !== null ? parseFloat(v) : 1;
  });
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(() => {
    const s = localStorage.getItem("player_speed");
    return s !== null ? parseFloat(s) : 1;
  });
  const [autoNext, setAutoNext] = useState(() => {
    const a = localStorage.getItem("player_autoNext");
    return a !== null ? a === "true" : true;
  });
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showVolumeSlider, setShowVolumeSlider] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [centerFlash, setCenterFlash] = useState(null); // "play" | "pause" | null
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(true);

  // Fetch video list
  useEffect(() => {
    api.getFeed().then((data) => {
      if (data.links) {
        setLinks(data.links);
        const idx = data.links.findIndex((l) => l.id === parseInt(id));
        setCurrentIndex(idx >= 0 ? idx : 0);
      }
      setLoading(false);
    });
  }, [id]);

  const link = links[currentIndex];

  // Fetch status for current link
  useEffect(() => {
    if (!link) return;
    setStatus({ liked: false, favorited: false, conquered: false });
    api.getLinkStatus(link.id).then((data) => {
      setStatus({ liked: data.liked, favorited: data.favorited, conquered: data.conquered });
    });
  }, [link]);

  // Auto-hide controls
  const resetHideTimer = useCallback(() => {
    setControlsVisible(true);
    clearTimeout(hideTimerRef.current);
    if (playing) {
      hideTimerRef.current = setTimeout(() => setControlsVisible(false), 3000);
    }
  }, [playing]);

  useEffect(() => {
    resetHideTimer();
    return () => clearTimeout(hideTimerRef.current);
  }, [playing, resetHideTimer]);

  // Sync volume/speed to video element
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.volume = muted ? 0 : volume;
    el.playbackRate = speed;
  }, [volume, muted, speed]);

  // Play video when link changes
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !link) return;
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    const timer = setTimeout(() => {
      el.play().then(() => setPlaying(true)).catch(() => {});
    }, 100);
    return () => clearTimeout(timer);
  }, [currentIndex, link]);

  // Show center flash icon
  function flashCenter(type) {
    setCenterFlash(type);
    setTimeout(() => setCenterFlash(null), 400);
  }

  function togglePlay() {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().then(() => { setPlaying(true); flashCenter("play"); });
    } else {
      el.pause();
      setPlaying(false);
      flashCenter("pause");
    }
  }

  function handleTimeUpdate() {
    const el = videoRef.current;
    if (!el || isDragging) return;
    setCurrentTime(el.currentTime);
  }

  function handleLoadedMetadata() {
    const el = videoRef.current;
    if (!el) return;
    setDuration(el.duration);
  }

  function handleEnded() {
    setPlaying(false);
    if (autoNext && currentIndex < links.length - 1) {
      goNext();
    }
  }

  function goPrev() {
    if (currentIndex > 0) setCurrentIndex(currentIndex - 1);
  }

  function goNext() {
    if (currentIndex < links.length - 1) setCurrentIndex(currentIndex + 1);
  }

  function handleProgressMouseDown(e) {
    e.preventDefault();
    setIsDragging(true);
    updateProgressFromEvent(e);
    document.addEventListener("mousemove", handleProgressMouseMove);
    document.addEventListener("mouseup", handleProgressMouseUp);
  }

  function handleProgressMouseMove(e) { updateProgressFromEvent(e); }

  function handleProgressMouseUp(e) {
    updateProgressFromEvent(e);
    setIsDragging(false);
    document.removeEventListener("mousemove", handleProgressMouseMove);
    document.removeEventListener("mouseup", handleProgressMouseUp);
  }

  function updateProgressFromEvent(e) {
    const bar = progressRef.current;
    const el = videoRef.current;
    if (!bar || !el || !duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setCurrentTime(ratio * duration);
    el.currentTime = ratio * duration;
  }

  function changeSpeed(newSpeed) {
    setSpeed(newSpeed);
    localStorage.setItem("player_speed", String(newSpeed));
    setShowSpeedMenu(false);
  }

  function toggleMute() { setMuted(!muted); }

  function handleVolumeChange(e) {
    const v = parseFloat(e.target.value);
    setVolume(v);
    setMuted(v === 0);
    localStorage.setItem("player_volume", String(v));
  }

  function toggleFullscreen() {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      el.requestFullscreen();
    }
  }

  function toggleAutoNext() {
    setAutoNext(!autoNext);
    localStorage.setItem("player_autoNext", String(!autoNext));
  }

  // Action handlers
  function handleAction(type) {
    if (!link) return;
    const fn = type === "like" ? api.toggleLike : type === "favorite" ? api.toggleFavorite : api.toggleConquer;
    const key = type === "like" ? "liked" : type === "favorite" ? "favorited" : "conquered";
    fn(link.id).then((data) => {
      setStatus((prev) => ({ ...prev, [key]: data[key] }));
    });
  }

  function close() { navigate("/"); }

  // Keyboard
  useEffect(() => {
    function handleKey(e) {
      if (e.code === "Space") { e.preventDefault(); togglePlay(); }
      if (e.code === "ArrowLeft") { const el = videoRef.current; if (el) el.currentTime = Math.max(0, el.currentTime - 5); }
      if (e.code === "ArrowRight") { const el = videoRef.current; if (el && duration) el.currentTime = Math.min(duration, el.currentTime + 5); }
      if (e.code === "Escape") { close(); }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [duration]);

  if (loading) {
    return <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#000", color: "#fff" }}>加载中...</div>;
  }

  if (!link) {
    return (
      <div style={{ height: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#000", color: "#fff", gap: 16 }}>
        <p>视频未找到</p>
        <button className="btn btn-primary" onClick={close}>返回首页</button>
      </div>
    );
  }

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div
      ref={containerRef}
      className={`player-page${!controlsVisible ? " idle" : ""}`}
      onMouseMove={resetHideTimer}
      onMouseLeave={() => playing && setControlsVisible(false)}
    >
      {/* Top-left Close button */}
      <button className={`player-close-btn${controlsVisible ? " visible" : ""}`} onClick={close} title="关闭">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>

      {/* Previous button */}
      {currentIndex > 0 && (
        <button className={`player-prev-btn${controlsVisible ? " visible" : ""}`} onClick={goPrev} title="上一个">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
      )}

      {/* Next button */}
      {currentIndex < links.length - 1 && (
        <button className={`player-next-btn${controlsVisible ? " visible" : ""}`} onClick={goNext} title="下一个">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      )}

      {/* Right Action Bar */}
      <div className={`player-action-bar${controlsVisible ? " visible" : ""}`}>
        {/* Author avatar */}
        <div className="player-avatar-ring">
          <div className="player-avatar">
            {(link.author || "?")[0]}
          </div>
        </div>

        {/* Like */}
        <button className={`player-action-item${status.liked ? " active" : ""}`} onClick={(e) => { e.stopPropagation(); handleAction("like"); }}>
          <div className={`player-action-icon${status.liked ? " accent" : ""}`}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill={status.liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </div>
          <span className="player-action-label">点赞</span>
        </button>

        {/* Favorite */}
        <button className={`player-action-item${status.favorited ? " active" : ""}`} onClick={(e) => { e.stopPropagation(); handleAction("favorite"); }}>
          <div className={`player-action-icon${status.favorited ? " accent2" : ""}`}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill={status.favorited ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          </div>
          <span className="player-action-label">收藏</span>
        </button>

        {/* Conquer / 斩杀 */}
        <button className={`player-action-item${status.conquered ? " active" : ""}`} onClick={(e) => { e.stopPropagation(); handleAction("conquer"); }}>
          <div className={`player-action-icon${status.conquered ? " accent" : ""}`}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill={status.conquered ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.5 17.5L3 6V3h3l11.5 11.5" />
              <path d="M15 22l-3-3 1.5-1.5L17 21l4-4 1.5 1.5z" />
              <path d="M18 11l1-4-4-1" />
              <line x1="3" y1="21" x2="12" y2="12" />
            </svg>
          </div>
          <span className="player-action-label">{status.conquered ? "已学会" : "斩杀"}</span>
        </button>
      </div>

      {/* Video area */}
      <div className="player-video-area" onClick={togglePlay}>
        <video
          ref={videoRef}
          src={`/api/links/${link.id}/stream`}
          playsInline
          preload="auto"
          poster={link.cover_url || undefined}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={handleEnded}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => {}}
        />

        {/* Center play/pause flash icon */}
        <div className={`player-center-icon${(centerFlash || !playing) ? " show" : ""} ${centerFlash || ""}`}>
          {centerFlash === "play" ? (
            <svg viewBox="0 0 24 24" fill="currentColor">
              <polygon points="6,3 20,12 6,21" />
            </svg>
          ) : centerFlash === "pause" ? (
            <svg viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="4" width="4" height="16" rx="1" />
              <rect x="14" y="4" width="4" height="16" rx="1" />
            </svg>
          ) : playing ? null : (
            <svg viewBox="0 0 24 24" fill="currentColor">
              <polygon points="6,3 20,12 6,21" />
            </svg>
          )}
        </div>
      </div>

      {/* Bottom-left video info */}
      <div className={`player-info-overlay${controlsVisible ? " visible" : ""}`}>
        <div className="player-info-author">@{link.author || "未知作者"}</div>
        <div className="player-info-title">{link.title || "无标题"}</div>
        {link.tags && link.tags.length > 0 && (
          <div className="player-info-tags">
            {link.tags.filter((t) => t.category === "point").slice(0, 4).map((t) => (
              <span key={t.id} className="player-tag-pill">{t.name}</span>
            ))}
          </div>
        )}
      </div>

      {/* Bottom controls */}
      <div className={`player-bottom-bar${controlsVisible ? " visible" : ""}`}>
        {/* Progress bar */}
        <div ref={progressRef} className="player-progress-bar" onMouseDown={handleProgressMouseDown}>
          <div className="player-progress-track">
            <div className="player-progress-buffered" />
            <div className="player-progress-filled" style={{ width: progress + "%" }} />
            <div className="player-progress-thumb" style={{ left: progress + "%" }} />
          </div>
        </div>

        <div className="player-controls-row">
          <div className="player-controls-left">
            <button className="player-ctrl-btn" onClick={(e) => { e.stopPropagation(); togglePlay(); }} title={playing ? "暂停" : "播放"}>
              {playing ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="6,3 20,12 6,21" />
                </svg>
              )}
            </button>
            <span className="player-time">{formatTime(currentTime)} / {formatTime(duration)}</span>
          </div>

          <div className="player-controls-right">
            {/* Auto-next */}
            <button className={`player-ctrl-btn${autoNext ? " active" : ""}`} onClick={(e) => { e.stopPropagation(); toggleAutoNext(); }} title={autoNext ? "关闭连播" : "开启连播"}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="13 17 18 12 13 7" />
                <polyline points="6 17 11 12 6 7" />
              </svg>
            </button>

            {/* Speed */}
            <div className="player-speed-wrapper">
              <button className="player-ctrl-btn" onClick={(e) => { e.stopPropagation(); setShowSpeedMenu(!showSpeedMenu); }} title="倍速">
                <span className="player-speed-label">{speed}x</span>
              </button>
              {showSpeedMenu && (
                <div className="player-speed-menu">
                  {SPEEDS.map((s) => (
                    <button key={s} className={`player-speed-option${speed === s ? " active" : ""}`} onClick={(e) => { e.stopPropagation(); changeSpeed(s); }}>
                      {s}x
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Volume */}
            <div className="player-volume-wrapper" onMouseEnter={() => setShowVolumeSlider(true)} onMouseLeave={() => setShowVolumeSlider(false)}>
              <button className="player-ctrl-btn" onClick={(e) => { e.stopPropagation(); toggleMute(); }} title={muted ? "取消静音" : "静音"}>
                {muted || volume === 0 ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" />
                  </svg>
                ) : volume < 0.5 ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
                  </svg>
                )}
              </button>
              {showVolumeSlider && (
                <div className="player-volume-slider">
                  <input type="range" min="0" max="1" step="0.05" value={muted ? 0 : volume} onChange={handleVolumeChange} className="player-volume-input" />
                </div>
              )}
            </div>

            {/* Fullscreen */}
            <button className="player-ctrl-btn" onClick={(e) => { e.stopPropagation(); toggleFullscreen(); }} title="全屏">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 3 21 3 21 9" /><polyline points="9 21 3 21 3 15" />
                <line x1="21" y1="3" x2="14" y2="10" /><line x1="3" y1="21" x2="10" y2="14" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
