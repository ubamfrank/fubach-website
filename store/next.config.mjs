/** @type {import('next').NextConfig} */

// Safe hardening only. A script-src CSP is NOT enforced here: checkout loads
// js.paystack.co and Paystack opens its own iframe, so a strict policy could break live payments.
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(self)' },
];

// Report-only: browsers log violations in the console but block nothing. Switch to enforcing
// (rename the header) only after a real Paystack checkout has run clean with it.
const cspReportOnly = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://js.paystack.co",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://api.paystack.co https://checkout.paystack.com",
  "frame-src https://checkout.paystack.com https://js.paystack.co",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join('; ');
securityHeaders.push({ key: 'Content-Security-Policy-Report-Only', value: cspReportOnly });

const nextConfig = {
  // Self-contained server output for the Docker image
  output: 'standalone',
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  // Umami analytics runs in its own container on the deploy_default network (~/umami on the VPS).
  // Only the tracker script and the collect endpoint are proxied; the dashboard stays private.
  async rewrites() {
    return [
      { source: '/u/script.js', destination: 'http://umami:3000/script.js' },
      { source: '/u/api/send', destination: 'http://umami:3000/api/send' },
    ];
  },
};

export default nextConfig;
