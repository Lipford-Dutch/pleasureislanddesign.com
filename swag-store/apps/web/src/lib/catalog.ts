import "server-only";
import { db } from "./db";

export const listCollections = () =>
  db.collection.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      products: {
        where: { active: true },
        orderBy: [{ featured: "desc" }, { name: "asc" }],
        include: { images: { orderBy: { sortOrder: "asc" }, take: 1 }, variants: { where: { active: true }, select: { priceCents: true } } },
      },
    },
  });

export const getProduct = (slug: string) =>
  db.product.findFirst({
    where: { slug, active: true },
    include: { images: { orderBy: { sortOrder: "asc" } }, variants: { where: { active: true }, orderBy: [{ color: "asc" }, { priceCents: "asc" }] }, collection: true },
  });
