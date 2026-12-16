"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Global error boundary:", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "Arial, sans-serif",
          background: "#f4f6fa",
          color: "#0f1d36",
          padding: "24px",
        }}
      >
        <div style={{ maxWidth: 520, textAlign: "center" }}>
          <h1 style={{ fontSize: 28, marginBottom: 10 }}>Something went wrong</h1>
          <p style={{ color: "#6c7791", fontSize: 14, lineHeight: 1.6, marginBottom: 22 }}>
            FindKero could not load this page. Please try again.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              background: "#0f8a5f",
              color: "#ffffff",
              border: 0,
              borderRadius: 12,
              padding: "12px 22px",
              fontWeight: 700,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
