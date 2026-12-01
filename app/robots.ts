import type { MetadataRoute } from 'next';

const AI_TRAINING_BOTS = [
  'GPTBot',
  'ClaudeBot',
  'anthropic-ai',
  'Claude-Web',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'Bytespider',
  'meta-externalagent',
  'Meta-ExternalFetcher',
  'FacebookBot',
  'PerplexityBot',
  'Amazonbot',
  'cohere-ai',
  'cohere-training-data-crawler',
  'Diffbot',
  'omgili',
  'omgilibot',
  'Timpibot',
  'ImagesiftBot',
  'YouBot',
  'AI2Bot',
  'Ai2Bot-Dolma',
  'PetalBot',
  'Kangaroo Bot',
  'Scrapy',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: AI_TRAINING_BOTS, disallow: '/' },
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/api', '/account'],
      },
    ],
  };
}
