const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://fubachventure.com';
const PRIVATE = ['/api/', '/cart', '/checkout', '/order-success'];

// AI assistants (ChatGPT, Claude, Gemini, Perplexity) are named explicitly so they can read and cite the shop.
const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'Google-Extended', 'PerplexityBot', 'Perplexity-User', 'Applebot-Extended', 'Bingbot'];

export default function robots() {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: PRIVATE },
      { userAgent: AI_BOTS, allow: ['/', '/llms.txt'], disallow: PRIVATE },
    ],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
