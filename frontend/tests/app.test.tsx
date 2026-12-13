import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "../src/App";

describe("Application", () => {
  it("renders the application heading", () => {
    render(<App />);

    expect(
      screen.getByRole("heading", {
        name: "Event Ticket Booking System",
        level: 1,
      }),
    ).toBeInTheDocument();
  });
});
