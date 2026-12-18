import {
  Car,
  Code2,
  MapPin,
  MonitorSmartphone,
  Printer,
  Shapes,
  UtensilsCrossed,
} from "lucide-react";

const CATEGORIES: Record<string, { icon: typeof Car; classes: string }> = {
  Travel: { icon: Car, classes: "bg-sky-100 text-sky-700" },
  Food: { icon: UtensilsCrossed, classes: "bg-orange-100 text-orange-700" },
  Equipment: { icon: MonitorSmartphone, classes: "bg-violet-100 text-violet-700" },
  Software: { icon: Code2, classes: "bg-indigo-100 text-indigo-700" },
  Venue: { icon: MapPin, classes: "bg-rose-100 text-rose-700" },
  Printing: { icon: Printer, classes: "bg-amber-100 text-amber-700" },
  Other: { icon: Shapes, classes: "bg-white/[0.08] text-slate-300" },
};

export function CategoryIcon({ category }: { category?: string | null }) {
  const entry = CATEGORIES[category ?? "Other"] ?? CATEGORIES.Other;
  const Icon = entry.icon;
  return (
    <span
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${entry.classes}`}
    >
      <Icon className="h-5 w-5" />
    </span>
  );
}

export function categoryColor(category?: string | null): string {
  const map: Record<string, string> = {
    Travel: "#0284c7",
    Food: "#ea580c",
    Equipment: "#7c3aed",
    Software: "#4f46e5",
    Venue: "#e11d48",
    Printing: "#d97706",
    Other: "#64748b",
  };
  return map[category ?? "Other"] ?? map.Other;
}
