/**
 * Self-contained dark login page rendered directly at GET/POST /admin/login.
 * Uses pure HTML + inline <style> (no <script> tags) so strict CSP
 * `script-src 'self'` applies with zero unsafe-inline scripts.
 */

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface RenderAdminLoginPageOptions {
  errorMessage?: string | null;
  usernameValue?: string;
}

export function renderAdminLoginPageHtml(options: RenderAdminLoginPageOptions = {}): string {
  const errorMessage = options.errorMessage?.trim() || '';
  const usernameValue = options.usernameValue ? escapeHtml(options.usernameValue) : '';

  const errorBlock = errorMessage
    ? `<div class="alert" role="alert" data-testid="admin-login-error">
        <svg class="alert-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
        <span>${escapeHtml(errorMessage)}</span>
      </div>`
    : '';

  return `<!doctype html>
<html lang="en-KE">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="robots" content="noindex, nofollow, noarchive" />
    <meta name="theme-color" content="#0E1116" />
    <title>Sign In | Mutai Motors Admin</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Sora:wght@600;700&subset=latin&display=swap"
      rel="stylesheet"
    />
    <style>
      *, *::before, *::after { box-sizing: border-box; }
      html, body {
        margin: 0;
        padding: 0;
        min-height: 100%;
        background-color: #0E1116;
        color: #F5F3EE;
        font-family: "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif;
        line-height: 1.5;
        -webkit-font-smoothing: antialiased;
      }
      .page {
        min-height: 100vh;
        display: flex;
        flex-direction: column;
        justify-content: center;
        padding: 40px 16px;
      }
      .stack {
        width: 100%;
        max-width: 448px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 24px;
      }
      .brand {
        text-align: center;
      }
      .brand-mark {
        display: inline-flex;
        flex-direction: column;
        align-items: center;
      }
      .brand-name {
        font-family: "Sora", ui-sans-serif, system-ui, -apple-system, sans-serif;
        font-weight: 600;
        font-size: 24px;
        letter-spacing: -0.02em;
        color: #FFFFFF;
        line-height: 1.2;
      }
      .brand-bar {
        margin-top: 6px;
        display: block;
        height: 2px;
        width: 56px;
        background-color: #B8935A;
      }
      .brand-sub {
        margin: 8px 0 0;
        font-size: 14px;
        color: #8A94A3;
      }
      .card {
        background-color: #FFFFFF;
        color: #0E1116;
        border: 1px solid #E2DDD4;
        border-radius: 8px;
        padding: 28px;
        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
      }
      @media (max-width: 480px) {
        .card { padding: 24px 20px; }
      }
      .card-head {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 20px;
      }
      .badge-icon {
        width: 40px;
        height: 40px;
        border-radius: 8px;
        background-color: #F5F3EE;
        border: 1px solid #E2DDD4;
        color: #7C5F30;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .badge-icon svg {
        width: 20px;
        height: 20px;
      }
      .card-title {
        margin: 0;
        font-family: "Sora", ui-sans-serif, system-ui, -apple-system, sans-serif;
        font-size: 18px;
        font-weight: 600;
        color: #0E1116;
        line-height: 1.25;
        letter-spacing: -0.02em;
      }
      .card-subtitle {
        margin: 2px 0 0;
        font-size: 12px;
        color: #4E5663;
      }
      .alert {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 12px 14px;
        margin-bottom: 18px;
        border-radius: 8px;
        background-color: rgba(214, 40, 40, 0.08);
        border: 1px solid rgba(214, 40, 40, 0.3);
        color: #B81F1F;
        font-size: 14px;
        font-weight: 500;
      }
      .alert-icon {
        width: 18px;
        height: 18px;
        flex-shrink: 0;
        margin-top: 2px;
      }
      .form {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .label {
        font-size: 14px;
        font-weight: 500;
        color: #0E1116;
      }
      .input {
        width: 100%;
        min-height: 48px;
        padding: 10px 14px;
        border-radius: 8px;
        border: 1px solid #E2DDD4;
        background-color: #FFFFFF;
        color: #0E1116;
        font-family: inherit;
        font-size: 16px;
        transition: border-color 150ms ease, box-shadow 150ms ease;
      }
      .input:focus {
        outline: none;
        border-color: #0E1116;
        box-shadow: 0 0 0 3px rgba(184, 147, 90, 0.25);
      }
      .submit-btn {
        margin-top: 4px;
        width: 100%;
        min-height: 48px;
        padding: 12px 20px;
        border: none;
        border-radius: 8px;
        background-color: #D62828;
        color: #FFFFFF;
        font-family: inherit;
        font-size: 16px;
        font-weight: 600;
        cursor: pointer;
        transition: background-color 150ms ease, transform 120ms ease;
      }
      .submit-btn:hover {
        background-color: #B81F1F;
      }
      .submit-btn:active {
        transform: scale(0.99);
      }
      .submit-btn:focus-visible {
        outline: 2px solid #0E1116;
        outline-offset: 2px;
      }
      .back-wrap {
        text-align: center;
      }
      .back-link {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 44px;
        padding: 0 12px;
        font-size: 14px;
        color: #8A94A3;
        text-decoration: underline;
        text-underline-offset: 4px;
        transition: color 150ms ease;
      }
      .back-link:hover {
        color: #FFFFFF;
      }
    </style>
  </head>
  <body>
    <main class="page">
      <div class="stack">
        <div class="brand">
          <div class="brand-mark">
            <span class="brand-name">Mutai Motors</span>
            <span class="brand-bar" aria-hidden="true"></span>
          </div>
          <p class="brand-sub">Dealer admin — Nakuru stock and enquiries</p>
        </div>

        <section class="card" data-testid="admin-login-card" aria-labelledby="admin-login-heading">
          <div class="card-head">
            <span class="badge-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
              </svg>
            </span>
            <div>
              <h1 id="admin-login-heading" class="card-title">Admin sign in</h1>
              <p class="card-subtitle">Enter your dealership username and password</p>
            </div>
          </div>

          ${errorBlock}

          <form method="POST" action="/admin/login" class="form" data-testid="admin-login-form">
            <div class="field">
              <label for="admin-username" class="label">Username</label>
              <input
                id="admin-username"
                name="username"
                type="text"
                autocomplete="username"
                autocapitalize="none"
                spellcheck="false"
                value="${usernameValue}"
                class="input"
                required
              />
            </div>

            <div class="field">
              <label for="admin-password" class="label">Password</label>
              <input
                id="admin-password"
                name="password"
                type="password"
                autocomplete="current-password"
                class="input"
                required
              />
            </div>

            <button type="submit" class="submit-btn" data-testid="admin-login-submit">
              Sign in
            </button>
          </form>
        </section>

        <div class="back-wrap">
          <a href="/" class="back-link">Back to Mutai Motors website</a>
        </div>
      </div>
    </main>
  </body>
</html>
`;
}
