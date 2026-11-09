import { createFileRoute } from "@tanstack/react-router";
import StoreApp from "@/components/store/StoreApp";
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { getPublicCatalog } from '@/lib/catalog.functions';

const catalogQuery = queryOptions({ queryKey: ['public-catalog'], queryFn: () => getPublicCatalog(), staleTime: 60_000 });

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  head: () => ({
    meta: [
      { title: "محلات علي صادق للتجارة العامة | تعز" },
      { name: "description", content: "محلات علي صادق للتجارة العامة في تعز، أسفل سوق ديلوكس. مواد غذائية ومنظفات بالجملة، الدفع بالريال اليمني عبر حاسب والتوصيل داخل تعز." },
      { property: "og:title", content: "محلات علي صادق للتجارة العامة" },
      { property: "og:description", content: "اطلب المواد الغذائية بالجملة في تعز مع التوصيل." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: 'og:url', content: 'https://ali-sadeq.lovable.app/' },
      { name: 'robots', content: 'index,follow' },
      { name: 'google-site-verification', content: 'E6r26i6yujWLctI1R4CJfTGLqKLPGsBZypWxdLW6l-U' },
    ],
    links: [{ rel: 'canonical', href: 'https://ali-sadeq.lovable.app/' }],
    scripts: [{ type: 'application/ld+json', children: JSON.stringify({
      '@context': 'https://schema.org', '@type': 'Store', name: 'محلات علي صادق للتجارة العامة',
      url: 'https://ali-sadeq.lovable.app/', telephone: '+967770414539',
      address: { '@type': 'PostalAddress', addressLocality: 'تعز', addressCountry: 'YE', streetAddress: 'أسفل سوق ديلوكس' },
    }) }],
  }),
  component: StorePage,
});

function StorePage() {
  const { data } = useSuspenseQuery(catalogQuery);
  return <StoreApp initialProducts={data} />;
}
