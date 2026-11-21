import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** 与 GreatUI 组件一致的 className 合并工具 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
