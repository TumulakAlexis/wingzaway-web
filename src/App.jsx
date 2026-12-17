import { useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import LoginPage from "./pages/loginpage.jsx";
import DashboardPage from "./pages/dashboardpage.jsx";
import ReportsPage from "./pages/reportspage.jsx";
import CctvMonitoringPage from "./pages/cctvmonitoringpage.jsx";

function AuthenticatedShell({ user, onLogout }) {
  const { pathname } = useLocation();
  const isCctvRoute = pathname === "/cctv";

  return (
    <>
      <div style={{ display: isCctvRoute ? "block" : "none" }}>
        <CctvMonitoringPage user={user} onLogout={onLogout} />
      </div>

      {!isCctvRoute && (
        <Routes>
          <Route
            path="/"
            element={<DashboardPage user={user} onLogout={onLogout} />}
          />
          <Route
            path="/reports"
            element={<ReportsPage user={user} onLogout={onLogout} />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </>
  );
}

export default function App() {
  const [user, setUser] = useState({ name: "Wingzaway Operator" });

  if (!user) {
    return <LoginPage onLoginSuccess={(loggedInUser) => setUser(loggedInUser)} />;
  }

  return (
    <BrowserRouter>
      <AuthenticatedShell user={user} onLogout={() => setUser(null)} />
    </BrowserRouter>
  );
}