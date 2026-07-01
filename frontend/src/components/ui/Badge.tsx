import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium leading-none ring-1 ring-inset",
  {
    variants: {
      variant: {
        default:    "bg-muted text-muted-foreground ring-border",
        primary:    "bg-primary/10 text-primary ring-primary/20",
        success:    "bg-green-500/10 text-green-400 ring-green-500/20",
        warning:    "bg-orange-500/10 text-orange-400 ring-orange-500/20",
        danger:     "bg-red-500/10 text-red-400 ring-red-500/20",
        purple:     "bg-purple-500/10 text-purple-400 ring-purple-500/20",
        blue:       "bg-blue-500/10 text-blue-400 ring-blue-500/20",
        gray:       "bg-zinc-500/10 text-zinc-400 ring-zinc-500/20",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

function Badge({ className, variant, dot, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && (
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ background: "currentColor" }}
        />
      )}
      {children}
    </span>
  );
}

export { Badge, badgeVariants };
