import { useEffect, useState } from "react";
import { Maximize2, Minimize2, Radio, Video, WifiOff } from "lucide-react";
import "../styles/dashboard.css";
import "../styles/dashboard-mobile.css";
import "../styles/cctv.css";
import Sidebar from "../components/sidebar/sidebar";

const FUNNEL_ORIGIN =
  import.meta.env.VITE_CCTV_FUNNEL_URL ||
  "https://mariquitserver.taild06cec.ts.net";

const INITIAL_CAMERAS = [
  {
    id: "CAM-01",
    name: "Area-A Main Gate",
    location: "Area-A",
    streamUrl: `${FUNNEL_ORIGIN}/stream.html?src=vigi_cam1&mode=mse,mp4,mjpeg`,
    snapshotUrl: `${FUNNEL_ORIGIN}/api/frame.jpeg?src=vigi_cam1`,
  },
  {
    id: "CAM-02",
    name: "Area-B Feeder Panel",
    location: "Area-B",
    streamUrl: null,
    snapshotUrl: null,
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

export default function CctvMonitoringPage({ user, onLogout }) {
  const [cameras, setCameras] = useState(() =>
    INITIAL_CAMERAS.map((c) => ({ ...c, online: false }))
  );
  const [selectedCamId, setSelectedCamId] = useState(INITIAL_CAMERAS[0].id);
  const [focusedView, setFocusedView] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkFeeds() {
      const results = await Promise.all(
        INITIAL_CAMERAS.map(async (cam) => {
          if (!cam.streamUrl || !cam.snapshotUrl) {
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
  const activeHasFeed = activeCam.online && Boolean(activeCam.streamUrl);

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

            <div className="cctv-viewport cctv-viewport--focus">
              {activeHasFeed ? (
                <iframe
                  src={activeCam.streamUrl}
                  title={`Focused - ${activeCam.id} ${activeCam.name}`}
                  allow="autoplay; fullscreen"
                  className="cctv-iframe-fill"
                />
              ) : (
                <div className="cctv-offline-box">
                  <WifiOff size={32} color="#f87171" />
                  <span>Camera Offline</span>
                </div>
              )}
            </div>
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
                    <span className="cctv-osd-badge">
                      {hasLiveFeed ? "LIVE" : "OFFLINE"}
                    </span>
                  </div>

                  <div className="cctv-viewport">
                    {hasLiveFeed ? (
                      <iframe
                        src={cam.streamUrl}
                        title={`${cam.id} - ${cam.name}`}
                        allow="autoplay; fullscreen"
                        className="cctv-iframe-fill"
                      />
                    ) : (
                      <div className="cctv-offline-box">
                        <WifiOff size={28} color="#f87171" />
                        <span>Camera Offline</span>
                      </div>
                    )}
                  </div>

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