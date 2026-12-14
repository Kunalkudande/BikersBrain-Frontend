import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AuthProvider, useAuth } from "./useAuth";
import { ApiError, authApi } from "@/lib/api";

function State() {
  const {isLoading, user} = useAuth();
  return <span>{isLoading ? "Loading" : user?.fullName ?? "Guest"}</span>;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

it.each([429, 503])("keeps the session and retries after HTTP %s", async status => {
  localStorage.setItem("accessToken", "test");
  vi.spyOn(authApi, "getMe")
    .mockRejectedValueOnce(new ApiError("Temporary error", status))
    .mockResolvedValueOnce({success:true,data:{fullName:"Test buyer"}});
  render(<AuthProvider><State/></AuthProvider>);
  fireEvent.click(await screen.findByText("Retry"));
  expect(await screen.findByText("Test buyer")).toBeTruthy();
  expect(localStorage.getItem("accessToken")).toBe("test");
});

it("clears a session after authentication is rejected", async () => {
  localStorage.setItem("accessToken", "test");
  vi.spyOn(authApi, "getMe").mockRejectedValueOnce(new ApiError("Invalid session",401));
  render(<AuthProvider><State/></AuthProvider>);
  expect(await screen.findByText("Guest")).toBeTruthy();
  expect(localStorage.getItem("accessToken")).toBeNull();
});
