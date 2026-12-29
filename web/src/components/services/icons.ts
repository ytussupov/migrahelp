import type { LucideIcon } from "lucide-react";
import {
  Ambulance, ArrowLeftRight, Baby, BadgeCheck, Banknote, BedDouble, Bike, BookA, BookOpen, Brain, Bridge, Briefcase, BriefcaseMedical,
  Building, Building2, Bus, CableCar, CalendarCheck, CalendarClock, Car, CardSim, Castle, CircleDollarSign, CircleGauge, CirclePlus,
  CircleQuestionMark, Contact, CreditCard, Euro, FerrisWheel, FileBadge, FileChartColumn, FileCog, FileImage, FilePlus, FileSearch, FileText,
  Flag, Flame, Flower2, Footprints, Gift, Globe, GraduationCap, Grid3x3, Hand, Hash, Heart, HeartPulse, House, IdCard, Info, Key, Landmark,
  Languages, Leaf, Library, ListChecks, Mail, Map, Megaphone, MessageCircleHeart, MessagesSquare, MonitorPlay, MoonStar, MountainSnow, Nfc,
  Package, Palette, Pencil, Percent, PersonStanding, Phone, Pill, Plane, PlaneLanding, PoundSterling, QrCode, RadioTower, Route, Scale,
  ScanLine, Search, Shield, ShieldAlert, ShieldCheck, ShieldEllipsis, ShieldHalf, Ship, ShoppingBag, ShoppingBasket, ShoppingCart, Signature,
  Smartphone, Snowflake, Sparkles, Star, Stethoscope, Sun, Tag, Tent, Theater, Ticket, Toothbrush, TrainFront, TramFront, Trash2,
  TreeDeciduous, TrendingUp, TriangleAlert, Tv, UserPlus, Users, UtensilsCrossed, Waves, Wifi, Zap,
} from "lucide-react";

/** SF Symbols used by the iOS screens, mapped to the closest lucide icons. Data files keep the lucide name. */
export const ICONS = {
  Ambulance, ArrowLeftRight, Baby, BadgeCheck, Banknote, BedDouble, Bike, BookA, BookOpen, Brain, Bridge, Briefcase, BriefcaseMedical,
  Building, Building2, Bus, CableCar, CalendarCheck, CalendarClock, Car, CardSim, Castle, CircleDollarSign, CircleGauge, CirclePlus,
  CircleQuestionMark, Contact, CreditCard, Euro, FerrisWheel, FileBadge, FileChartColumn, FileCog, FileImage, FilePlus, FileSearch, FileText,
  Flag, Flame, Flower2, Footprints, Gift, Globe, GraduationCap, Grid3x3, Hand, Hash, Heart, HeartPulse, House, IdCard, Info, Key, Landmark,
  Languages, Leaf, Library, ListChecks, Mail, Map, Megaphone, MessageCircleHeart, MessagesSquare, MonitorPlay, MoonStar, MountainSnow, Nfc,
  Package, Palette, Pencil, Percent, PersonStanding, Phone, Pill, Plane, PlaneLanding, PoundSterling, QrCode, RadioTower, Route, Scale,
  ScanLine, Search, Shield, ShieldAlert, ShieldCheck, ShieldEllipsis, ShieldHalf, Ship, ShoppingBag, ShoppingBasket, ShoppingCart, Signature,
  Smartphone, Snowflake, Sparkles, Star, Stethoscope, Sun, Tag, Tent, Theater, Ticket, Toothbrush, TrainFront, TramFront, Trash2,
  TreeDeciduous, TrendingUp, TriangleAlert, Tv, UserPlus, Users, UtensilsCrossed, Waves, Wifi, Zap,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;
export const iconFor = (name: IconName): LucideIcon => ICONS[name];
