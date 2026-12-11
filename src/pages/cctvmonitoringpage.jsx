import { useEffect, useRef, useState } from "react";
import {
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
import Hls from "hls.js"; // HLS: for MediaMTX cameras only

const FUNNEL_ORIGIN =
  import.meta.env.VITE_CCTV_FUNNEL_URL ||
  "https://mariquitserver.taild06cec.ts.net";

// HLS: MediaMTX origin (no trailing slash in .env)
const HLS_ORIGIN = import.meta.env.VITE_CCTV_HLS_URL || "";

// HLS: which cameras use MediaMTX
const HLS_CAMERA_IDS = ["CAM-02"];
const isHlsCam = (cam) => HLS_CAMERA_IDS.includes(cam.id);

const INITIAL_CAMERAS = [
  {
    id: "CAM-01",
    name: "Area-A Main Gate",
    location: "Area-A",
    streamUrl: `${FUNNEL_ORIGIN}/api/stream.mp4?src=vigi_cam1`,
    snapshotUrl: `${FUNNEL_ORIGIN}/api/frame.jpeg?src=vigi_cam1`,
  },
  {
    id: "CAM-02",
    name: "Area-B Feeder Panel",
    location: "Area-B",
    // HLS: playlist, not the HTML player page
    streamUrl: HLS_ORIGIN ? `${HLS_ORIGIN}/cam001/index.m3u8` : null,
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

// ORIGINAL (go2rtc): unchanged
function probeCameraReachable(snapshotUrl, timeoutMs = 4000) {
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

// HLS: online check for MediaMTX (fetches the playlist)
async function probeHlsReachable(url, timeoutMs = 8000) {
  if (!url) return false;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { cache: "no-store", signal: ctrl.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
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
  const hasLiveFeed = cam.online && Boolean(cam.streamUrl);
  const isHls = isHlsCam(cam); // HLS

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = muted;
  }, [muted, hasLiveFeed]);

  // HLS: runs only for MediaMTX cameras, skipped for go2rtc
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !hasLiveFeed || !isHls) return;

    let hls;
    if (Hls.isSupported()) {
      hls = new Hls({ lowLatencyMode: true });
      hls.loadSource(cam.streamUrl);
      hls.attachMedia(video);
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = cam.streamUrl; // Safari / iPhone
    }
    return () => hls?.destroy();
  }, [cam.streamUrl, hasLiveFeed, isHls]);

  const handleFullscreenClick = (e) => {
    e.stopPropagation();
    const target = boxRef.current || videoRef.current;
    if (!target) return;

    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => { });
      return;
    }
    if (target.requestFullscreen) {
      target.requestFullscreen().catch(() => { });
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
        videoRef.current.play?.().catch(() => { });
      }
    }
    onToggleMute(nextMuted);
  };

  return (
    <div
      ref={boxRef}
      className={`cctv-viewport ${isFocused ? "cctv-viewport--focus" : ""}`}
    >
      {hasLiveFeed ? (
        <>
          <video
            ref={videoRef}
            src={isHls ? undefined : cam.streamUrl} // HLS cams: hls.js attaches
            autoPlay
            muted={muted}
            playsInline
            disablePictureInPicture
            controlsList="nodownload noplaybackrate noremoteplayback"
            className="cctv-video-fill"
          />

          <div className="cctv-overlay-controls">
            <button
              type="button"
              className="cctv-ctrl-btn"
              onClick={handleMuteClick}
              title={muted ? "Unmute sound" : "Mute sound"}
              aria-label={muted ? "Unmute sound" : "Mute sound"}
            >
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>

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
    INITIAL_CAMERAS.map((c) => ({ ...c, online: false }))
  );
  const [selectedCamId, setSelectedCamId] = useState(INITIAL_CAMERAS[0].id);
  const [focusedView, setFocusedView] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    let active = true;

    async function checkFeeds() {
      const results = await Promise.all(
        INITIAL_CAMERAS.map(async (cam) => {
          if (!cam.streamUrl) {
            return { ...cam, online: false };
          }

          // HLS (MediaMTX) camera
          if (isHlsCam(cam)) {
            if (!HLS_ORIGIN) return { ...cam, online: false };
            const isReachableHls = await probeHlsReachable(cam.streamUrl);
            return { ...cam, online: isReachableHls };
          }

          // go2rtc camera (original behaviour)
          if (!cam.snapshotUrl) {
            return { ...cam, online: false };
          }
          const isReachable = await probeCameraReachable(cam.snapshotUrl);
          return { ...cam, online: isReachable };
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
              const hasLiveFeed = cam.online && Boolean(cam.streamUrl);

              return (
                <article
                  key={cam.id}
                  onClick={() => setSelectedCamId(cam.id)}
                  className={`cctv-tile ${isSelected ? "is-selected" : ""} ${cam.online ? "is-online" : "is-offline"
                    }`}
                >
                  <div className="cctv-osd-top">
                    <span className="cctv-osd-id">
                      <span
                        className={`cctv-dot ${cam.online ? "is-live" : "is-down"
                          }`}
                      />
                      {cam.id}
                    </span>
                    <span className="cctv-osd-badge">
                      {hasLiveFeed ? "LIVE" : "OFFLINE"}
                    </span>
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
                      className={`wz-status-inline ${cam.online ? "wz-status-online" : "wz-status-offline"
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