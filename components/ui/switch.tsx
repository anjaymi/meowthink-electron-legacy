
import * as React from "react"
import { cn } from "../../lib/utils"

// A lightweight implementation of Switch that doesn't strictly require @radix-ui/react-switch dependency
// but mimics its API and visual style perfectly, fully compatible with our Tailwind bridge.

interface SwitchProps extends React.InputHTMLAttributes<HTMLInputElement> {
    checked?: boolean;
    onCheckedChange?: (checked: boolean) => void;
}

const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(
  ({ className, checked, onCheckedChange, ...props }, ref) => {
    
    // Handle both controlled and uncontrolled usage patterns if needed, 
    // but here we primarily support controlled via onCheckedChange
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (onCheckedChange) {
            onCheckedChange(e.target.checked);
        }
    };

    return (
      <label className={cn(
          "peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50",
          checked ? "bg-primary" : "bg-muted",
          className
      )}>
        <input 
            type="checkbox" 
            className="sr-only" 
            checked={checked} 
            onChange={handleChange}
            ref={ref}
            {...props} 
        />
        <span
          className={cn(
            "pointer-events-none block h-5 w-5 rounded-full bg-background shadow-lg ring-0 transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0",
            checked ? "translate-x-5" : "translate-x-0"
          )}
        />
      </label>
    )
  }
)
Switch.displayName = "Switch"

export { Switch }
