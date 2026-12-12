import logo from "@/assets/rangpur-stock-logo.png.asset.json";
import { cn } from "@/lib/utils";
export function BrandLogo({ className }: { className?: string }) {
  return <img src={logo.url} alt="Rangpur Stock logo" width={40} height={40} className={cn("h-10 w-10 shrink-0 rounded-md object-contain", className)} />;
}
