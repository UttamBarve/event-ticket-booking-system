import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { AuthProvider } from "../src/context/AuthProvider";

const fetchMock = vi.fn();

function renderApp(path = "/login") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

function loginResponse(role: "user" | "admin" = "user") {
  const payload = btoa(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
  );

  return Response.json({
    message: "Login successful",
    token: `header.${payload}.signature`,
    user: {
      id: "user-1",
      name: "Example User",
      email: "user@example.com",
      role,
    },
  });
}

function submitLogin() {
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "user@example.com" },
  });

  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "password123" },
  });

  fireEvent.click(screen.getByRole("button", { name: "Login" }));
}

function submitRegistration() {
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Example User" },
  });

  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "user@example.com" },
  });

  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "password123" },
  });

  fireEvent.click(screen.getByRole("button", { name: "Register" }));
}

describe("Authentication pages", () => {
  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("redirects guests from the home page to login", async () => {
    renderApp("/");

    expect(
      await screen.findByRole("heading", { name: "Login" }),
    ).toBeInTheDocument();
  });

  it("logs in a regular user and allows logout", async () => {
    fetchMock
      .mockResolvedValueOnce(loginResponse())
      .mockImplementation(async () => Response.json({ events: [] }));

    renderApp();
    submitLogin();

    expect(
      await screen.findByRole("heading", { name: "Upcoming Events" }),
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/auth/login"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          email: "user@example.com",
          password: "password123",
        }),
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Logout" }));

    expect(
      await screen.findByRole("heading", { name: "Login" }),
    ).toBeInTheDocument();

    expect(localStorage.getItem("event-booking-session")).toBeNull();
  });

  it("redirects administrators to the admin dashboard", async () => {
    fetchMock
      .mockResolvedValueOnce(loginResponse("admin"))
      .mockImplementation(async () => Response.json({ events: [] }));

    renderApp();
    submitLogin();

    expect(
      await screen.findByRole("heading", { name: "Admin Dashboard" }),
    ).toBeInTheDocument();

    expect(await screen.findByText("No events to manage.")).toBeInTheDocument();
  });

  it("displays invalid login credentials", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ message: "Invalid credentials" }, { status: 401 }),
    );

    renderApp();
    submitLogin();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid credentials",
    );
  });

  it("allows navigation to registration", async () => {
    renderApp();

    fireEvent.click(screen.getByRole("link", { name: "Create an account" }));

    expect(
      await screen.findByRole("heading", { name: "Register" }),
    ).toBeInTheDocument();
  });

  it("registers a user and redirects to login", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        {
          message: "User registered successfully",
          user: {
            id: "user-1",
            name: "Example User",
            email: "user@example.com",
            role: "user",
          },
        },
        { status: 201 },
      ),
    );

    renderApp("/register");
    submitRegistration();

    expect(
      await screen.findByRole("heading", { name: "Login" }),
    ).toBeInTheDocument();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Registration successful. Please log in.",
    );

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/auth/register"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          name: "Example User",
          email: "user@example.com",
          password: "password123",
        }),
      }),
    );

    expect(localStorage.getItem("event-booking-session")).toBeNull();
  });

  it("displays duplicate email errors", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ message: "Email already registered" }, { status: 409 }),
    );

    renderApp("/register");
    submitRegistration();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email already registered",
    );
  });

  it("displays backend validation details", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        {
          message: "Validation failed",
          errors: [
            {
              field: "password",
              message: "Password is too long",
            },
          ],
        },
        { status: 400 },
      ),
    );

    renderApp("/register");
    submitRegistration();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Password is too long",
    );
  });

  it("disables login while a request is pending", () => {
    fetchMock.mockImplementation(() => new Promise<Response>(() => {}));

    renderApp();
    submitLogin();

    expect(
      screen.getByRole("button", { name: "Logging in..." }),
    ).toBeDisabled();
  });

  it("prevents unauthenticated access to the admin page", async () => {
    renderApp("/admin");

    expect(
      await screen.findByRole("heading", { name: "Login" }),
    ).toBeInTheDocument();
  });
});
