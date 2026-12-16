import {
  Briefcase,
  Building2,
  Car,
  Clapperboard,
  Cpu,
  Factory,
  GraduationCap,
  HardHat,
  HeartPulse,
  Landmark,
  Megaphone,
  Printer,
  Ship,
  Shirt,
  ShoppingBag,
  Store,
  Tractor,
  Truck,
  UtensilsCrossed,
  Zap,
  Hotel,
} from "lucide-react";

export function CategoryIcon({
  category,
  className = "w-5 h-5",
}: {
  category: string;
  className?: string;
}) {
  switch (category) {
    case "real-estate-property":
      return <Building2 className={className} />;
    case "advertising-marketing":
      return <Megaphone className={className} />;
    case "manufacturing":
      return <Factory className={className} />;
    case "printing-publishing":
      return <Printer className={className} />;
    case "construction":
      return <HardHat className={className} />;
    case "retail-wholesale":
      return <Store className={className} />;
    case "import-export":
      return <Ship className={className} />;
    case "technology-it":
      return <Cpu className={className} />;
    case "finance-investment":
      return <Landmark className={className} />;
    case "healthcare":
      return <HeartPulse className={className} />;
    case "education-training":
      return <GraduationCap className={className} />;
    case "transportation-logistics":
      return <Truck className={className} />;
    case "hospitality-tourism":
      return <Hotel className={className} />;
    case "food-beverage":
      return <UtensilsCrossed className={className} />;
    case "agriculture-farming":
      return <Tractor className={className} />;
    case "energy-utilities":
      return <Zap className={className} />;
    case "automotive":
      return <Car className={className} />;
    case "professional-services":
      return <Briefcase className={className} />;
    case "fashion-lifestyle":
      return <Shirt className={className} />;
    case "entertainment-media":
      return <Clapperboard className={className} />;
    default:
      return <ShoppingBag className={className} />;
  }
}
