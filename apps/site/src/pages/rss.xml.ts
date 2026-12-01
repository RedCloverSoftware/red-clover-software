import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { getSettings, getStudies } from '../lib/cms';
import { expandTokens } from '../lib/contentTokens';
import { publicDate } from '../lib/seo';
export const GET: APIRoute = async (context) => {
  const [studies, settings] = await Promise.all([getStudies(), getSettings()]);
  return rss({ title: 'Red Clover Software · Case Studies', description: 'Project stories from a developer-led studio.', site: context.site!, items: studies.map(source => {
    const study = expandTokens(source, settings);
    const published = publicDate(study.publishedAt);
    return { title: study.title, description: study.summary, link: `/work/${study.slug}`, pubDate: published ? new Date(published) : undefined };
  }) });
};
