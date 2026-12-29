export type VariantDTO = {
  id: string;
  name: string;
  nameAm: string | null;
  priceDelta: number;
  isDefault: boolean;
  isAvailable: boolean;
};

export type AddOnDTO = {
  id: string;
  name: string;
  nameAm: string | null;
  price: number;
};

export type ProductDTO = {
  id: string;
  slug: string;
  name: string;
  nameAm: string | null;
  description: string;
  descriptionAm: string | null;
  basePrice: number;
  image: string | null;
  categoryImage: string | null;
  isAvailable: boolean;
  isFeatured: boolean;
  isPopular: boolean;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  categoryNameAm: string | null;
  variants: VariantDTO[];
  addOns: AddOnDTO[];
};

export type CategoryDTO = {
  id: string;
  slug: string;
  name: string;
  nameAm: string | null;
  description: string | null;
  descriptionAm: string | null;
  image: string | null;
  productCount: number;
};

export type ZoneDTO = {
  id: string;
  name: string;
  nameAm: string | null;
  fee: number;
  etaMinutes: number;
};

export type EventTypeDTO = {
  id: string;
  slug: string;
  name: string;
  nameAm: string | null;
  description: string | null;
  descriptionAm: string | null;
  image: string | null;
};

export type PackageDTO = {
  id: string;
  slug: string;
  name: string;
  nameAm: string | null;
  description: string;
  descriptionAm: string | null;
  pricing: "PER_PERSON" | "FLAT" | "CUSTOM";
  price: number | null;
  minGuests: number | null;
  maxGuests: number | null;
  features: string[];
  featuresAm: string[];
  isFeatured: boolean;
  items: { name: string; nameAm: string | null; quantity: number }[];
};

export type ServiceDTO = {
  id: string;
  name: string;
  nameAm: string | null;
  description: string | null;
  descriptionAm: string | null;
  price: number;
  unit: string;
};

export type ReviewDTO = {
  id: string;
  customerName: string;
  rating: number;
  comment: string;
  category: string | null;
  createdAt: string;
};
