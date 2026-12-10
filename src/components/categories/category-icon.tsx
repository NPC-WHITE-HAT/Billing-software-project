import {
  Armchair,
  Croissant,
  Footprints,
  Gem,
  Pill,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Stethoscope,
  Store,
  Truck,
  UtensilsCrossed,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { BusinessCategoryIconName } from "@/lib/categories/registry";

const CATEGORY_ICON_COMPONENTS: Readonly<
  Record<BusinessCategoryIconName, LucideIcon>
> = {
  Shirt,
  Footprints,
  ShoppingBasket,
  Smartphone,
  Gem,
  Sparkles,
  Stethoscope,
  UtensilsCrossed,
  Armchair,
  Wrench,
  Croissant,
  Pill,
  Truck,
  Store,
};

interface CategoryIconProps {
  name: BusinessCategoryIconName;
  className?: string;
}

export function CategoryIcon({ name, className }: CategoryIconProps) {
  const Icon = CATEGORY_ICON_COMPONENTS[name] ?? Store;
  return <Icon className={className} aria-hidden="true" />;
}
