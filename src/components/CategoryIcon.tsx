import {
  Briefcase,
  Car,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  PartyPopper,
  Shirt,
  ShoppingBag,
  Smartphone,
  UtensilsCrossed,
  Wrench,
} from "lucide-react";

export function CategoryIcon({
  category,
  className = "w-5 h-5",
}: {
  category: string;
  className?: string;
}) {
  switch (category) {
    case "mobiles":
      return <Smartphone className={className} />;
    case "cars":
      return <Car className={className} />;
    case "property":
      return <Home className={className} />;
    case "electronics":
      return <Laptop className={className} />;
    case "fashion":
      return <Shirt className={className} />;
    case "shops":
      return <ShoppingBag className={className} />;
    case "services":
      return <Wrench className={className} />;
    case "food":
      return <UtensilsCrossed className={className} />;
    case "jobs":
      return <Briefcase className={className} />;
    case "health":
      return <HeartPulse className={className} />;
    case "education":
      return <GraduationCap className={className} />;
    case "events":
      return <PartyPopper className={className} />;
    default:
      return <ShoppingBag className={className} />;
  }
}
