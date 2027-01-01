import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import { authService } from "@/lib/api/auth";
import { briefsService, normalizeBriefContent } from "@/lib/api/briefs";
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from "@/lib/api/client";
import { isBackendConfigured, resolveApiBaseUrl } from "@/lib/api/config";
import {
  evaluatePasswordCriteria,
  sanitizeInternalNextPath,
  validateConfirmPassword,
  validateEmailAddress,
  validateLoginPassword,
  validatePersonName,
  validateStrongPassword,
} from "@/lib/validation/auth";

class MemoryStorage {
  #store = new Map<string, string>();
  getItem(key: string): string | null {
    return this.#store.has(key) ? (this.#store.get(key) ?? null) : null;
  }
  setItem(key: string, value: string): void {
    this.#store.set(key, value);
  }
  removeItem(key: string): void {
    this.#store.delete(key);
  }
  clear(): void {
    this.#store.clear();
  }
}

const localStorageMock = new MemoryStorage();
const sessionStorageMock = new MemoryStorage();

Object.defineProperty(globalThis, "window", {
  value: {
    localStorage: localStorageMock,
    sessionStorage: sessionStorageMock,
  },
  configurable: true,
});

beforeEach(() => {
  localStorageMock.clear();
  sessionStorageMock.clear();
});

test("auth validators enforce strict signup, login, and confirmation rules", () => {
  assert.equal(validatePersonName("Priyal", "First name"), undefined);
  assert.ok(validatePersonName("A", "First name"));
  assert.ok(validatePersonName("User123", "First name"));

  assert.equal(validateEmailAddress("priyal@company.com"), undefined);
  assert.ok(validateEmailAddress("not-an-email"));
  assert.ok(validateEmailAddress("user@domain.c"));

  assert.equal(validateStrongPassword("Strong!Pass1"), undefined);
  assert.ok(validateStrongPassword("weak"));
  assert.ok(validateStrongPassword("Strong Pass!1"));
  assert.ok(validateStrongPassword("alllowercase!1"));

  const criteria = evaluatePasswordCriteria("Strong!Pass1");
  assert.deepEqual(criteria, {
    minLength: true,
    hasUppercase: true,
    hasLowercase: true,
    hasNumber: true,
    hasSpecial: true,
    noSpaces: true,
  });

  assert.equal(validateLoginPassword("Password!1"), undefined);
  assert.ok(validateLoginPassword("bad pw!1"));

  assert.equal(validateConfirmPassword("Strong!Pass1", "Strong!Pass1"), undefined);
  assert.ok(validateConfirmPassword("Strong!Pass1", "Mismatch!Pass2"));
});

test("sanitizeInternalNextPath prevents open redirects", () => {
  assert.equal(sanitizeInternalNextPath("/dashboard"), "/dashboard");
  assert.equal(
    sanitizeInternalNextPath("/dashboard/projects/abc-123"),
    "/dashboard/projects/abc-123",
  );
  assert.equal(sanitizeInternalNextPath("//evil.example.com"), "/dashboard");
  assert.equal(sanitizeInternalNextPath("https://evil.example.com"), "/dashboard");
  assert.equal(sanitizeInternalNextPath(null), "/dashboard");
});

test("token storage respects rememberMe flag and clears completely", () => {
  setStoredToken("tok-remember", true);
  assert.equal(localStorageMock.getItem("briefgenix_access_token"), "tok-remember");
  assert.equal(sessionStorageMock.getItem("briefgenix_access_token"), null);
  assert.equal(getStoredToken(), "tok-remember");

  setStoredToken("tok-session", false);
  assert.equal(localStorageMock.getItem("briefgenix_access_token"), null);
  assert.equal(sessionStorageMock.getItem("briefgenix_access_token"), "tok-session");
  assert.equal(getStoredToken(), "tok-session");

  clearStoredToken();
  assert.equal(getStoredToken(), null);
});

test("authService hits real endpoints, sends bearer auth, and clears token on 401/logout", async () => {
  const calls: Array<{ url: string; method?: string; auth?: string | null }> = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    calls.push({ url, method: init?.method, auth: headers.get("Authorization") });

    if (url.endsWith("/api/auth/signup")) {
      return new Response(
        JSON.stringify({
          user: {
            id: "u-1",
            full_name: "Priyal Marathe",
            email: "priyal@example.com",
          },
          access_token: "token-abc",
          message: "Account created successfully.",
        }),
        { status: 201, headers: { "content-type": "application/json" } },
      );
    }

    if (url.endsWith("/api/auth/me")) {
      if (headers.get("Authorization") === "Bearer token-abc") {
        return new Response(
          JSON.stringify({
            id: "u-1",
            full_name: "Priyal Marathe",
            email: "priyal@example.com",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          error: { code: "unauthorized", message: "Authentication required." },
        }),
        { status: 401, headers: { "content-type": "application/json" } },
      );
    }

    if (url.endsWith("/api/auth/logout")) {
      return new Response(
        JSON.stringify({ message: "Signed out successfully." }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }

    if (url.endsWith("/api/auth/forgot-password")) {
      return new Response(
        JSON.stringify({
          error: {
            code: "email_delivery_unavailable",
            message: "SMTP_HOST not configured.",
          },
        }),
        { status: 503, headers: { "content-type": "application/json" } },
      );
    }

    return new Response("Not found", { status: 404 });
  }) as typeof fetch;

  try {
    const signup = await authService.signup({
      fullName: "Priyal Marathe",
      email: "priyal@example.com",
      password: "Strong!Password1",
      acceptTerms: true,
    });
    assert.equal(signup.ok, true);
    if (signup.ok) {
      assert.equal(signup.data.user.fullName, "Priyal Marathe");
      assert.equal(signup.data.accessToken, "token-abc");
    }
    assert.equal(getStoredToken(), "token-abc");

    const me = await authService.getMe();
    assert.equal(me.ok, true);
    assert.equal(calls.at(-1)?.auth, "Bearer token-abc");

    const forgot = await authService.forgotPassword({
      email: "priyal@example.com",
    });
    assert.equal(forgot.ok, false);
    if (!forgot.ok) {
      assert.equal(forgot.error.status, 503);
    }

    await authService.logout();
    assert.equal(getStoredToken(), null);

    // Subsequent 401 clears any tampered token in storage
    setStoredToken("stale-token", true);
    const unauth = await authService.getMe();
    assert.equal(unauth.ok, false);
    assert.equal(getStoredToken(), null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("briefsService normalizes all 12 brief sections and exports real PDF responses", async () => {
  const originalFetch = globalThis.fetch;
  setStoredToken("brief-token", true);

  const normalized = normalizeBriefContent({
    overview: "Clinic booking portal",
    functional_requirements: [
      {
        id: "r1",
        description: "Online booking",
        classification: "Confirmed",
        review_status: "developer_approved",
        is_client_confirmed: false,
        evidence: [],
      },
    ],
  });
  assert.deepEqual(normalized.user_roles, []);
  assert.deepEqual(normalized.workflows, []);
  assert.deepEqual(normalized.technical_requirements, []);
  assert.deepEqual(normalized.acceptance_criteria, []);
  assert.equal(normalized.functional_requirements[0]?.is_client_confirmed, false);

  globalThis.fetch = (async () =>
    new Response(new Blob(["%PDF-1.4\n%%EOF"], { type: "application/pdf" }), {
      status: 200,
      headers: {
        "content-type": "application/pdf",
        "content-disposition": 'attachment; filename="briefgenix-demo-1234.pdf"',
      },
    })) as typeof fetch;

  try {
    const exported = await briefsService.exportBriefPdf("brief-1234");
    assert.equal(exported.ok, true);
    if (exported.ok) {
      assert.equal(exported.data.filename, "briefgenix-demo-1234.pdf");
      assert.equal(exported.data.blob.size > 0, true);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("resolveApiBaseUrl supports localhost dev, explicit URLs, and Vercel same-origin deployments", () => {
  const prevApiUrl = process.env.NEXT_PUBLIC_API_URL;
  const prevWindow = globalThis.window;

  try {
    delete process.env.NEXT_PUBLIC_API_URL;
    assert.equal(resolveApiBaseUrl(), "http://localhost:8000");

    process.env.NEXT_PUBLIC_API_URL = "/";
    assert.equal(resolveApiBaseUrl(), "");
    assert.equal(isBackendConfigured(), true);

    process.env.NEXT_PUBLIC_API_URL = "https://api.briefgenix.example/";
    assert.equal(resolveApiBaseUrl(), "https://api.briefgenix.example");

    delete process.env.NEXT_PUBLIC_API_URL;
    Object.defineProperty(globalThis, "window", {
      value: {
        localStorage: localStorageMock,
        sessionStorage: sessionStorageMock,
        location: { hostname: "briefgenix.vercel.app" },
      },
      configurable: true,
    });
    assert.equal(resolveApiBaseUrl(), "");

    Object.defineProperty(globalThis, "window", {
      value: {
        localStorage: localStorageMock,
        sessionStorage: sessionStorageMock,
        location: { hostname: "localhost" },
      },
      configurable: true,
    });
    assert.equal(resolveApiBaseUrl(), "http://localhost:8000");
  } finally {
    if (prevApiUrl === undefined) {
      delete process.env.NEXT_PUBLIC_API_URL;
    } else {
      process.env.NEXT_PUBLIC_API_URL = prevApiUrl;
    }
    Object.defineProperty(globalThis, "window", {
      value: prevWindow,
      configurable: true,
    });
  }
});
