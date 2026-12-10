import React from 'react';
import { cn } from '../../lib/format';

interface ContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: 'div' | 'section' | 'header' | 'footer' | 'main' | 'nav';
  size?: 'default' | 'narrow';
}

export function Container({
  as: Component = 'div',
  size = 'default',
  className,
  children,
  ...rest
}: ContainerProps) {
  return (
    <Component
      className={cn(
        'w-full mx-auto px-4 sm:px-6 lg:px-8',
        size === 'narrow' ? 'max-w-[960px]' : 'max-w-[1200px]',
        className,
      )}
      {...rest}
    >
      {children}
    </Component>
  );
}
