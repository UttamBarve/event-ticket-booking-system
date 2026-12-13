import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/auth-context";

export default function Header() {
  const { user, logout } = useAuth();

  function navClass({ isActive }: { isActive: boolean }) {
    return isActive
      ? "font-medium text-indigo-600"
      : "font-medium text-slate-600 hover:text-indigo-600";
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
        <Link to="/">
          <h1 className="text-xl font-bold text-slate-900">
            Event Ticket Booking System
          </h1>
        </Link>

        {user && (
          <nav
            aria-label="Main navigation"
            className="flex flex-wrap items-center gap-5 text-sm"
          >
            <NavLink to="/events" className={navClass}>
              Events
            </NavLink>

            <NavLink to="/bookings" className={navClass}>
              My Bookings
            </NavLink>

            {user.role === "admin" && (
              <NavLink to="/admin" className={navClass}>
                Admin
              </NavLink>
            )}

            <span className="text-slate-500">{user.name}</span>

            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-slate-300 px-4 py-2 hover:bg-slate-100"
            >
              Logout
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}
