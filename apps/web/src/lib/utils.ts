import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Joins class names. When two Tailwind classes clash, the last one wins. */
export function cn(...classes: ClassValue[]) {
  return twMerge(clsx(classes));
}
