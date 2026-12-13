import { Navigate, Route, Routes } from "react-router-dom";
import Header from "./components/Header";
import { RequireAuth } from "./components/RequireAuth";
import { useAuth } from "./context/auth-context";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";

function App() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header />

      <main className="mx-auto max-w-7xl px-6 py-6">
        <Routes>
          <Route
            path="/"
            element={
              <Navigate
                to={user?.role === "admin" ? "/admin" : "/events"}
                replace
              />
            }
          />

          <Route path="/login" element={<LoginPage />} />

          <Route path="/register" element={<RegisterPage />} />

          <Route element={<RequireAuth />}>
            <Route
              path="/events"
              element={<h2 className="text-2xl font-bold">Upcoming Events</h2>}
            />

            <Route
              path="/bookings"
              element={<h2 className="text-2xl font-bold">My Bookings</h2>}
            />
          </Route>

          <Route element={<RequireAuth adminOnly />}>
            <Route
              path="/admin"
              element={<h2 className="text-2xl font-bold">Admin Dashboard</h2>}
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
