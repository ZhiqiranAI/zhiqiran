import { createFileRoute } from "@tanstack/react-router";

import { ProductsPage } from "@/components/products-page";
import { buildPageMeta } from "@/lib/site-meta";

export const Route = createFileRoute("/products")({
  head: () =>
    buildPageMeta(
      "学科产品矩阵",
      "查看知其文、知其数、知其理、知其化、知其史五个学科子产品的定位、能力标签与场景价值。",
    ),
  component: ProductsPage,
});
