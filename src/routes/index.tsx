import { createFileRoute } from "@tanstack/react-router";
import StoreApp from "@/components/store/StoreApp";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "محلات علي صادق للتجارة العامة | تعز" },
      { name: "description", content: "متجر جملة للمواد الغذائية والمنظفات في تعز، بالريال اليمني والسعودي مع التوصيل." },
      { property: "og:title", content: "محلات علي صادق للتجارة العامة" },
      { property: "og:description", content: "اطلب المواد الغذائية بالجملة في تعز مع التوصيل." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StoreApp,
});
