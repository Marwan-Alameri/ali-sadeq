import { describe, expect, it } from 'vitest';
import { sitemapXML } from '@/lib/sitemap';
describe('Public sitemap', () => {
  it('uses the public store URL without invented modification dates', () => {
    const xml = sitemapXML('https://ali-sadeq.lovable.app', [{path:'/'}]);
    expect(xml).toContain('<loc>https://ali-sadeq.lovable.app/</loc>');
    expect(xml).not.toContain('<lastmod>');
  });
  it('rejects paths that could point outside the store', () => {
    expect(() => sitemapXML('https://ali-sadeq.lovable.app', [{path:'//other.example/'}])).toThrow();
  });
});