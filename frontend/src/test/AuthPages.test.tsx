import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "@/context/AuthContext";
import { I18nProvider } from "@/context/I18nContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { LoginPage } from "@/pages/auth/LoginPage";
import { RegisterPage } from "@/pages/auth/RegisterPage";

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <ThemeProvider>
      <I18nProvider>
        <AuthProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </AuthProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

describe("Auth pages", () => {
  it("renders login form and validates empty submit", async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    expect(
      screen.getByRole("heading", { name: /sign in to athletiq/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(
      await screen.findByText(/enter a valid email address/i)
    ).toBeInTheDocument();
  });

  it("renders 2-step register form and requires consent on step 2", async () => {
    const user = userEvent.setup();
    renderWithProviders(<RegisterPage />);

    await user.type(screen.getByLabelText(/full name/i), "Priya Nair");
    await user.type(screen.getByLabelText(/email address/i), "priya@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "Password123!");
    await user.click(screen.getByRole("button", { name: /continue/i }));

    expect(await screen.findByText(/step 2 of 2/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(
      await screen.findByText(/must accept the privacy and consent policy/i)
    ).toBeInTheDocument();
  });
});
