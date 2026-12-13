import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AuthContext } from "../src/context/auth-context";
import { RequireAuth } from "../src/components/RequireAuth";

function renderRoute(path: string, role: "user" | "admin" | null) {
  const user = role
    ? {
        id: "user-1",
        name: "Example User",
        email: "user@example.com",
        role,
      }
    : null;

  return render(
    <AuthContext.Provider
      value={{
        user,
        login: vi.fn(),
        logout: vi.fn(),
        request: vi.fn(),
      }}
    >
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<h1>Login</h1>} />

          <Route element={<RequireAuth />}>
            <Route path="/events" element={<h1>Events</h1>} />
          </Route>

          <Route element={<RequireAuth adminOnly />}>
            <Route path="/admin" element={<h1>Admin Dashboard</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe("Protected routes", () => {
  it("redirects unauthenticated users to login", async () => {
    renderRoute("/events", null);

    expect(
      await screen.findByRole("heading", {
        name: "Login",
      }),
    ).toBeInTheDocument();
  });

  it("allows authenticated users to access events", () => {
    renderRoute("/events", "user");

    expect(
      screen.getByRole("heading", {
        name: "Events",
      }),
    ).toBeInTheDocument();
  });

  it("redirects unauthenticated admin visitors to login", async () => {
    renderRoute("/admin", null);

    expect(
      await screen.findByRole("heading", {
        name: "Login",
      }),
    ).toBeInTheDocument();
  });

  it("prevents regular users from accessing admin pages", async () => {
    renderRoute("/admin", "user");

    expect(
      await screen.findByRole("heading", {
        name: "Events",
      }),
    ).toBeInTheDocument();
  });

  it("allows administrators to access admin pages", () => {
    renderRoute("/admin", "admin");

    expect(
      screen.getByRole("heading", {
        name: "Admin Dashboard",
      }),
    ).toBeInTheDocument();
  });
});
