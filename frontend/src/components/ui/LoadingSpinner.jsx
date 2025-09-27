/**
 * LoadingSpinner Component
 * 
 * Reusable loading spinner for API requests and data loading operations
 * Updated to match the design system and provide more variants
 */

import React from 'react';
import { cn } from '../../utils/cn';

const LoadingSpinner = ({ 
  size = 'medium',
  text = 'Loading...',
  variant = 'primary',
  className = '',
  fullPage = false
}) => {
  // Size classes for different spinner sizes
  const sizeClasses = {
    xs: 'w-3 h-3 border-1',
    small: 'w-4 h-4 border-2',
    medium: 'w-8 h-8 border-2',
    large: 'w-12 h-12 border-3',
    xl: 'w-16 h-16 border-4',
  };
  
  // Variant classes for different colors
  const variantClasses = {
    primary: 'border-t-blue-600 border-blue-200',
    secondary: 'border-t-gray-600 border-gray-200',
    white: 'border-t-white border-white/30',
    success: 'border-t-green-600 border-green-200',
    danger: 'border-t-red-600 border-red-200',
    warning: 'border-t-orange-600 border-orange-200',
  };

  const containerClasses = fullPage 
    ? "fixed inset-0 flex flex-col items-center justify-center bg-white/80 z-50" 
    : "flex flex-col items-center justify-center p-4";

  return (
    <div className={cn(containerClasses, className)}>
      <div 
        className={cn(
          sizeClasses[size] || sizeClasses.medium,
          variantClasses[variant] || variantClasses.primary,
          "rounded-full animate-spin"
        )}
      ></div>
      {text && (
        <p className="mt-3 text-gray-700 text-sm font-medium">{text}</p>
      )}
    </div>
  );
};

export default LoadingSpinner;