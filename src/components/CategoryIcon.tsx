import {
  Briefcase,
  Car,
  Gamepad2,
  Gift,
  GraduationCap,
  Heart,
  Home,
  Repeat,
  ShoppingBag,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';
import { CategoryIconKey } from '../types/tracker';

interface CategoryIconProps {
  icon: CategoryIconKey;
  emoji?: string;
  className?: string;
}

export function CategoryIcon({ icon, emoji, className = 'w-4 h-4' }: CategoryIconProps) {
  if (emoji) {
    return (
      <span className="leading-none text-sm select-none" aria-hidden="true">
        {emoji}
      </span>
    );
  }

  switch (icon) {
    case 'utensils':
      return <Utensils className={className} />;
    case 'car':
      return <Car className={className} />;
    case 'shopping-bag':
      return <ShoppingBag className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'gamepad':
      return <Gamepad2 className={className} />;
    case 'graduation-cap':
      return <GraduationCap className={className} />;
    case 'wallet':
      return <Wallet className={className} />;
    case 'briefcase':
      return <Briefcase className={className} />;
    case 'trending-up':
      return <TrendingUp className={className} />;
    case 'home':
      return <Home className={className} />;
    case 'gift':
      return <Gift className={className} />;
    case 'repeat':
      return <Repeat className={className} />;
    default:
      return <Wallet className={className} />;
  }
}
