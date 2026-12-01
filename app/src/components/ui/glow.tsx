import React from "react";
import { cn } from "@/lib/utils";
import { cva, VariantProps } from "class-variance-authority";

const glowVariants = cva("absolute w-full", {
  variants: {
    variant: {
      top: "top-0",
      above: "-top-[128px]",
      bottom: "bottom-0",
      below: "-bottom-[128px]",
      center: "top-[50%]",
    },
  },
  defaultVariants: {
    variant: "top",
  },
});

const Glow = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof glowVariants>
>(({ className, variant, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(glowVariants({ variant }), className)}
    {...props}
  >
    <div
      aria-hidden="true"
      className="bg-brand/60 absolute inset-0 h-[128px] w-full rounded-full opacity-50 blur-[100px]"
    />
    <div
      aria-hidden="true"
      className="bg-brand-foreground/60 absolute inset-x-[15%] h-[128px] w-[70%] rounded-full opacity-50 blur-[100px]"
    />
  </div>
));
Glow.displayName = "Glow";

export { Glow };
