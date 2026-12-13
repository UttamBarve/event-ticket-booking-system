import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import App from "../src/App";
import { AuthProvider } from "../src/context/AuthProvider";

describe("Application", () => {
  it("renders the application heading", () => {
    localStorage.clear();

    render(
      <MemoryRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", {
        name: "Event Ticket Booking System",
        level: 1,
      }),
    ).toBeInTheDocument();
  });
});
