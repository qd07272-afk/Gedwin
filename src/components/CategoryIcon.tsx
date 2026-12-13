import React from 'react';
import {
  BookOpen,
  Car,
  Coffee,
  Dog,
  Droplets,
  Gamepad2,
  Gift,
  HeartPulse,
  Home,
  Music,
  Package,
  Plane,
  Shirt,
  ShoppingCart,
  Tag,
  Utensils,
  Wifi,
  Zap,
} from 'lucide-react-native';

export const CATEGORY_ICON_OPTIONS = [
  { key: 'utensils', label: 'Ăn uống' },
  { key: 'shopping-cart', label: 'Đi chợ' },
  { key: 'home', label: 'Nhà ở' },
  { key: 'zap', label: 'Điện' },
  { key: 'droplets', label: 'Nước' },
  { key: 'wifi', label: 'Internet' },
  { key: 'package', label: 'Gia đình' },
  { key: 'car', label: 'Di chuyển' },
  { key: 'coffee', label: 'Cà phê' },
  { key: 'heart-pulse', label: 'Y tế' },
  { key: 'shirt', label: 'Mua sắm' },
  { key: 'gift', label: 'Quà tặng' },
  { key: 'dog', label: 'Thú cưng' },
  { key: 'gamepad-2', label: 'Giải trí' },
  { key: 'book-open', label: 'Học tập' },
  { key: 'plane', label: 'Du lịch' },
  { key: 'music', label: 'Âm nhạc' },
  { key: 'tag', label: 'Khác' },
] as const;

export const CATEGORY_COLOR_OPTIONS = [
  '#F97316',
  '#10B981',
  '#3B82F6',
  '#EAB308',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#EF4444',
  '#64748B',
] as const;

interface CategoryIconProps {
  name: string;
  size?: number;
  color?: string;
}

export function CategoryIcon({ name, size = 18, color = '#FFFFFF' }: CategoryIconProps) {
  switch (name) {
    case 'utensils':
      return <Utensils size={size} color={color} />;
    case 'shopping-cart':
      return <ShoppingCart size={size} color={color} />;
    case 'home':
      return <Home size={size} color={color} />;
    case 'zap':
      return <Zap size={size} color={color} />;
    case 'droplets':
      return <Droplets size={size} color={color} />;
    case 'wifi':
      return <Wifi size={size} color={color} />;
    case 'package':
      return <Package size={size} color={color} />;
    case 'car':
      return <Car size={size} color={color} />;
    case 'coffee':
      return <Coffee size={size} color={color} />;
    case 'heart-pulse':
      return <HeartPulse size={size} color={color} />;
    case 'shirt':
      return <Shirt size={size} color={color} />;
    case 'gift':
      return <Gift size={size} color={color} />;
    case 'dog':
      return <Dog size={size} color={color} />;
    case 'gamepad-2':
      return <Gamepad2 size={size} color={color} />;
    case 'book-open':
      return <BookOpen size={size} color={color} />;
    case 'plane':
      return <Plane size={size} color={color} />;
    case 'music':
      return <Music size={size} color={color} />;
    default:
      return <Tag size={size} color={color} />;
  }
}
