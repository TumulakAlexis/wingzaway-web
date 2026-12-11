import { useEffect, useRef, useState } from "react";
import {
  Loader2,
  Maximize2,
  Minimize2,
  Radio,
  Video,
  Volume2,
  VolumeX,
  WifiOff,
} from "lucide-react";
import "../styles/dashboard.css";
import "../styles/dashboard-mobile.css";
import "../styles/cctv.css";
import Sidebar from "../components/sidebar/sidebar";

const API_ORIGIN = (import.meta.env.VITE_API_ORIGIN || "").replace(/\/+$/, "");
const MAX_CONSECUTIVE_FAILURES = 2;

const INITIAL_CAMERAS = [
  {
    id: "CAM-01",
    name: "Area-A Main Gate",
    location: "Area-A",
    streamUrl: API_ORIGIN ? `${API_ORIGIN}/api/cctv/CAM-01/stream.mp4` : null,
    snapshotUrl: API_ORIGIN ? `${API_ORIGIN}/api/cctv/CAM-01/snapshot` : null,
  },
  {
    id: "CAM-02",
    name: "Area-B Feeder Panel",
    location: "Area-B",
    streamUrl: "https://resistant-ambien-loans-drive.trycloudflare.com/cam001/",
    snapshotUrl: null,
    isMediaMtxEmbed: true,
  },
  {
    id: "CAM-03",
    name: "Area-C Perimeter",
    location: "Area-C",
    streamUrl: null,
    snapshotUrl: null,
  },
  {
    id: "CAM-04",
    name: "Control Enclosure",
    location: "Substation",
    streamUrl: null,
    snapshotUrl: null,
  },
];

function probeCameraReachable(snapshotUrl, timeoutMs = 8000) {
  return new Promise((resolve) => {
    if (!snapshotUrl) {
      resolve(false);
      return;
    }

    let settled = false;
    const img = new Image();
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        img.src = "";
        resolve(false);
      }
    }, timeoutMs);

    img.onload = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(true);
      }
    };

    img.onerror = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(false);
      }
    };

    const sep = snapshotUrl.includes("?") ? "&" : "?";
    img.src = `${snapshotUrl}${sep}_t=${Date.now()}`;
  });
}

function CameraViewport({
  cam,
  isFocused = false,
  muted,
  onToggleMute,
  onRequestFullscreen,
}) {
  const boxRef = useRef(null);
  const videoRef = useRef(null);
  const retryTimerRef = useRef(null);
  const [videoReady, setVideoReady] = useState(false);

  const isEmbed = Boolean(cam.isMediaMtxEmbed && cam.streamUrl);
  const hasConfiguredFeed = isEmbed || Boolean(cam.streamUrl && cam.snapshotUrl);
  const showLivePlayer = hasConfiguredFeed && (isEmbed || cam.online);
  const showLoading = !isEmbed && hasConfiguredFeed && (cam.checking || !videoReady);

  useEffect(() => {
    setVideoReady(false);
  }, [cam.id, cam.streamUrl, cam.online]);

  useEffect(() => {
    return () => {
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = muted;
  }, [muted, showLivePlayer]);

  const handleVideoError = () => {
    setVideoReady(false);
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
    }
    retryTimerRef.current = setTimeout(() => {
      const video = videoRef.current;
      if (video && cam.streamUrl) {
        const sep = cam.streamUrl.includes("?") ? "&" : "?";
        video.src = `${cam.streamUrl}${sep}_r=${Date.now()}`;
        video.load();
        video.play?.().catch(() => {});
      }
    }, 1500);
  };

  const handleFullscreenClick = (e) => {
    e.stopPropagation();
    const target = boxRef.current || videoRef.current;
    if (!target) return;

    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
      return;
    }
    if (target.requestFullscreen) {
      target.requestFullscreen().catch(() => {});
    } else if (videoRef.current?.webkitEnterFullscreen) {
      videoRef.current.webkitEnterFullscreen();
    }
    onRequestFullscreen?.();
  };

  const handleMuteClick = (e) => {
    e.stopPropagation();
    const nextMuted = !muted;
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
      if (!nextMuted) {
        videoRef.current.play?.().catch(() => {});
      }
    }
    onToggleMute(nextMuted);
  };

  return (
    <div
      ref={boxRef}
      className={`cctv-viewport ${isFocused ? "cctv-viewport--focus" : ""}`}
    >
      {showLivePlayer ? (
        <>
          {isEmbed ? (
            <iframe
              src={cam.streamUrl}
              title={`${cam.id} - ${cam.name}`}
              allow="autoplay; fullscreen; camera; microphone"
              className="cctv-video-fill"
              style={{ border: 0 }}
            />
          ) : (
            <video
              ref={videoRef}
              src={cam.streamUrl}
              autoPlay
              muted={muted}
              playsInline
              disablePictureInPicture
              controlsList="nodownload noplaybackrate noremoteplayback"
              onLoadedData={() => setVideoReady(true)}
              onCanPlay={() => setVideoReady(true)}
              onPlaying={() => setVideoReady(true)}
              onWaiting={() => setVideoReady(false)}
              onError={handleVideoError}
              className="cctv-video-fill"
            />
          )}

          {showLoading && (
            <div className="cctv-loading-overlay" aria-live="polite">
              <Loader2 size={isFocused ? 30 : 24} className="cctv-spinner" />
              <span>Loading live feed...</span>
            </div>
          )}

          <div className="cctv-overlay-controls">
            {!isEmbed && (
              <button
                type="button"
                className="cctv-ctrl-btn"
                onClick={handleMuteClick}
                title={muted ? "Unmute sound" : "Mute sound"}
                aria-label={muted ? "Unmute sound" : "Mute sound"}
              >
                {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
              </button>
            )}

            <button
              type="button"
              className="cctv-ctrl-btn"
              onClick={handleFullscreenClick}
              title="Fullscreen"
              aria-label="Fullscreen"
            >
              <Maximize2 size={15} />
            </button>
          </div>
        </>
      ) : showLoading ? (
        <div className="cctv-loading-box" aria-live="polite">
          <Loader2 size={isFocused ? 30 : 26} className="cctv-spinner" />
          <span>Connecting to feed...</span>
        </div>
      ) : (
        <div className="cctv-offline-box">
          <WifiOff size={isFocused ? 32 : 28} color="#f87171" />
          <span>Camera Offline</span>
        </div>
      )}
    </div>
  );
}

export default function CctvMonitoringPage({ user, onLogout }) {
  const [cameras, setCameras] = useState(() =>
    INITIAL_CAMERAS.map((c) => ({
      ...c,
      online: Boolean(c.isMediaMtxEmbed && c.streamUrl),
      checking: Boolean(!c.isMediaMtxEmbed && c.streamUrl && c.snapshotUrl),
    }))
  );
  const [selectedCamId, setSelectedCamId] = useState(INITIAL_CAMERAS[0].id);
  const [focusedView, setFocusedView] = useState(false);
  const [muted, setMuted] = useState(true);
  const failCountsRef = useRef(new Map());

  useEffect(() => {
    let active = true;

    async function checkFeeds() {
      const results = await Promise.all(
        INITIAL_CAMERAS.map(async (cam) => {
          if (cam.isMediaMtxEmbed && cam.streamUrl) {
            return { ...cam, online: true, checking: false };
          }

          if (!cam.streamUrl || !cam.snapshotUrl) {
            return { ...cam, online: false, checking: false };
          }

          const reachable = await probeCameraReachable(cam.snapshotUrl);
          const prevFails = failCountsRef.current.get(cam.id) || 0;

          if (reachable) {
            failCountsRef.current.set(cam.id, 0);
            return { ...cam, online: true, checking: false };
          }

          const nextFails = prevFails + 1;
          failCountsRef.current.set(cam.id, nextFails);

          return {
            ...cam,
            online: nextFails < MAX_CONSECUTIVE_FAILURES,
            checking: false,
          };
        })
      );

      if (active) {
        setCameras(results);
      }
    }

    checkFeeds();
    const interval = setInterval(checkFeeds, 10000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const activeCam =
    cameras.find((c) => c.id === selectedCamId) || cameras[0];
  const onlineCount = cameras.filter((c) => c.online).length;

  const getBadgeLabel = (cam) => {
    if (cam.online) return "LIVE";
    if (cam.checking && cam.streamUrl && cam.snapshotUrl) return "CONNECTING";
    return "OFFLINE";
  };

  return (
    <div className="wz-layout">
      <Sidebar user={user} onLogout={onLogout} />

      <main className="wz-main">
        <header className="wz-topbar">
          <div className="wz-page-heading">
            <h1>CCTV Monitoring</h1>
            <p>Live camera feeds paired with Wingzaway field sites.</p>
          </div>

          <div className="wz-topbar-actions">
            <span className="wz-clock-pill">
              <Radio size={15} color="#00a88f" />
              <strong>
                {onlineCount}/{cameras.length} Online
              </strong>
              <span>•</span>
              <span>{activeCam.id}</span>
            </span>
          </div>
        </header>

        {focusedView && (
          <section className="wz-card cctv-focus-stage">
            <div className="cctv-stage-bar">
              <div className="cctv-stage-meta">
                <span className="cctv-cam-tag">{activeCam.id}</span>
                <strong>{activeCam.name}</strong>
                <span className="cctv-cam-loc">({activeCam.location})</span>
              </div>
              <button
                type="button"
                className="wz-btn wz-btn-ghost wz-btn-sm cctv-icon-btn"
                onClick={() => setFocusedView(false)}
              >
                <Minimize2 size={14} />
                Exit Focus
              </button>
            </div>

            <CameraViewport
              cam={activeCam}
              isFocused
              muted={muted}
              onToggleMute={setMuted}
            />
          </section>
        )}

        <section className="wz-card">
          <div className="cctv-section-head">
            <div>
              <h2 className="wz-card-title">Camera Feeds</h2>
              <p className="wz-card-subtitle">
                Select a camera slot to inspect live surveillance or expand view.
              </p>
            </div>

            <button
              type="button"
              className="wz-btn wz-btn-primary wz-btn-sm cctv-icon-btn"
              onClick={() => setFocusedView((prev) => !prev)}
            >
              {focusedView ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              {focusedView ? "Grid View" : `Focus ${activeCam.id}`}
            </button>
          </div>

          <div className="cctv-grid">
            {cameras.map((cam) => {
              const isSelected = cam.id === selectedCamId;

              return (
                <article
                  key={cam.id}
                  onClick={() => setSelectedCamId(cam.id)}
                  className={`cctv-tile ${isSelected ? "is-selected" : ""} ${
                    cam.online ? "is-online" : "is-offline"
                  }`}
                >
                  <div className="cctv-osd-top">
                    <span className="cctv-osd-id">
                      <span
                        className={`cctv-dot ${
                          cam.online ? "is-live" : "is-down"
                        }`}
                      />
                      {cam.id}
                    </span>
                    <span className="cctv-osd-badge">{getBadgeLabel(cam)}</span>
                  </div>

                  <CameraViewport
                    cam={cam}
                    muted={muted}
                    onToggleMute={setMuted}
                  />

                  <div className="cctv-tile-footer">
                    <div>
                      <div className="cctv-cam-name">{cam.name}</div>
                      <div className="cctv-cam-loc">{cam.location}</div>
                    </div>
                    <span
                      className={`wz-status-inline ${
                        cam.online ? "wz-status-online" : "wz-status-offline"
                      }`}
                    >
                      <Video size={14} />
                      {cam.online ? "Online" : "Offline"}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}