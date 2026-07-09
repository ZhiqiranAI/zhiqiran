import { createFileRoute } from "@tanstack/react-router";

import { ContactPage } from "@/components/contact-page";
import { buildPageMeta } from "@/lib/site-meta";

export const Route = createFileRoute("/contact")({
  head: () =>
    buildPageMeta(
      "联系合作",
      "查看知其然的产品体验、合作咨询与品牌联系入口，并了解官网主站当前提供的常见问题说明。",
    ),
  component: ContactPage,
});
