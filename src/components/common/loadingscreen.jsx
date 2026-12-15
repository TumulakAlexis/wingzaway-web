// src/components/common/LoadingScreen.jsx
import { Lottie } from "lottie-react";

export default function LoadingScreen({
  isLoading = true,
  message = "Loading dashboard...",
  animationPath = "/loading.json",
  size = 160,
}) {
  if (!isLoading) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(244, 247, 246, 0.92)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
      }}
    >
      <Lottie
        src={animationPath}
        loop={true}
        autoplay={true}
        style={{ width: size, height: size }}
      />

      {message && (
        <p
          style={{
            marginTop: "0.75rem",
            fontSize: "0.95rem",
            fontWeight: 500,
            color: "#162421",
          }}
        >
          {message}
        </p>
      )}
    </div>
  );
}