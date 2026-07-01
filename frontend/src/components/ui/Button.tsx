import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium tracking-widest uppercase transition-all duration-150 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-30 select-none relative overflow-hidden",
  {
    variants: {
      variant: {
        default: [
          "border border-primary/70 text-primary bg-primary/8",
          "hover:bg-primary/15 hover:border-primary",
          "hover:shadow-[0_0_10px_#00ff41,0_0_20px_#00ff4155,inset_0_0_10px_#00ff4108]",
          "active:shadow-[0_0_6px_#00ff41,inset_0_0_6px_#00ff4112]",
        ],
        ghost: [
          "text-muted-foreground border border-transparent",
          "hover:text-primary hover:border-primary/30 hover:bg-primary/6",
          "hover:shadow-[0_0_8px_#00ff4144]",
        ],
        outline: [
          "border border-border/60 text-foreground/80 bg-transparent",
          "hover:border-primary/50 hover:text-primary hover:bg-primary/6",
          "hover:shadow-[0_0_8px_#00ff4133]",
        ],
        subtle: [
          "bg-muted/80 text-foreground border border-border/40",
          "hover:bg-muted hover:border-border/70",
        ],
        danger: [
          "border border-destructive/60 text-destructive bg-destructive/8",
          "hover:bg-destructive/16 hover:border-destructive",
          "hover:shadow-[0_0_10px_#ff330066]",
        ],
      },
      size: {
        default: "h-9 px-5 py-2",
        sm:      "h-7 px-3 text-xs",
        lg:      "h-10 px-7 text-base",
        icon:    "h-8 w-8 tracking-normal",
      },
    },
    defaultVariants: {
      variant: "default",
      size:    "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
