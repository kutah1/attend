import React from 'react';
import { cn } from '../../utils/cn';

const Progress = React.forwardRef(({ 
  className, 
  value = 0, 
  max = 100, 
  variant = 'primary',
  thickness = 'default',
  showValue = false,
  ...props 
}, ref) => {
  const variants = {
    primary: "bg-blue-600",
    secondary: "bg-gray-600",
    success: "bg-green-600",
    danger: "bg-red-600",
    warning: "bg-orange-500",
    info: "bg-cyan-600"
  };

  const thicknessClasses = {
    thin: "h-1",
    default: "h-2",
    thick: "h-3",
    xl: "h-4"
  };
  
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  
  return (
    <div className="w-full">
      <div
        ref={ref}
        className={cn(
          "relative w-full overflow-hidden rounded-full bg-gray-200",
          thicknessClasses[thickness] || thicknessClasses.default,
          className
        )}
        {...props}
      >
        <div
          className={cn(
            "h-full w-full flex-1 transition-all duration-300 ease-in-out",
            variants[variant] || variants.primary
          )}
          style={{ transform: `translateX(-${100 - percentage}%)` }}
        />
      </div>
      
      {showValue && (
        <div className="flex justify-end mt-1">
          <span className="text-xs font-medium text-gray-600">{Math.round(percentage)}%</span>
        </div>
      )}
    </div>
  );
});

Progress.displayName = "Progress";

export { Progress };