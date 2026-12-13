import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../src/context/AuthProvider";
import { useAuth } from "../src/context/auth-context";

const storageKey = "event-booking-session";

const user = {
  id: "user-1",
  name: "Example User",
  email: "user@example.com",
  role: "user",
};

function createToken(seconds = 3600) {
  const payload = btoa(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + seconds,
    }),
  );

  return `header.${payload}.signature`;
}

function saveSession(seconds = 3600) {
  const token = createToken(seconds);

  localStorage.setItem(storageKey, JSON.stringify({ token, user }));

  return token;
}

function TestComponent() {
  const { user, login, logout, request } = useAuth();

  return (
    <>
      <p>{user ? user.name : "Guest"}</p>

      <button
        onClick={() =>
          void login({
            email: "user@example.com",
            password: "password123",
          }).catch(() => undefined)
        }
      >
        Login
      </button>

      <button onClick={logout}>Logout</button>

      <button onClick={() => void request("/events").catch(() => undefined)}>
        Load events
      </button>
    </>
  );
}

function renderAuth() {
  return render(
    <AuthProvider>
      <TestComponent />
    </AuthProvider>,
  );
}

describe("Authentication context", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("logs in and persists the authenticated session", async () => {
    const token = createToken();

    fetchMock.mockResolvedValue(
      Response.json({
        message: "Login successful",
        token,
        user,
      }),
    );

    renderAuth();
    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    expect(await screen.findByText("Example User")).toBeInTheDocument();

    expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual({
      token,
      user,
    });
  });

  it("restores a valid persisted session", () => {
    saveSession();
    renderAuth();

    expect(screen.getByText("Example User")).toBeInTheDocument();
  });

  it("clears the session on logout", () => {
    saveSession();
    renderAuth();

    expect(screen.getByText("Example User")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Logout" }));

    expect(screen.getByText("Guest")).toBeInTheDocument();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it("rejects an expired persisted session", () => {
    saveSession(-60);
    renderAuth();

    expect(screen.getByText("Guest")).toBeInTheDocument();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it("logs out when a protected request returns 401", async () => {
    const token = saveSession();

    fetchMock.mockResolvedValue(
      Response.json({ message: "Token expired" }, { status: 401 }),
    );

    renderAuth();
    expect(screen.getByText("Example User")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Load events" }));

    await waitFor(() => {
      expect(screen.getByText("Guest")).toBeInTheDocument();
      expect(localStorage.getItem(storageKey)).toBeNull();
    });

    const options = fetchMock.mock.calls[0][1];

    expect(new Headers(options.headers).get("Authorization")).toBe(
      `Bearer ${token}`,
    );
  });

  it("automatically expires an active session", () => {
    vi.useFakeTimers();
    saveSession(1);
    renderAuth();

    expect(screen.getByText("Example User")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(screen.getByText("Guest")).toBeInTheDocument();
    expect(localStorage.getItem(storageKey)).toBeNull();
  });
});
