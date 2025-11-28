import React from 'react';
import { cn } from '@/lib/utils';

/**
 * AnimatedCube Component
 * 
 * A complex, responsive 3D animated component consisting of three nested cubes
 * rotating at different speeds and directions.
 * 
 * Improvements:
 * - Uses CSS variables for size calculations, reducing JS overhead.
 * - Leverages Tailwind's theme colors for dark/light mode compatibility.
 * - Implements glassmorphism with backdrop-blur.
 * - Uses box-shadow for inset effects to reduce DOM node count.
 * - Performance optimized with will-change-transform.
 */

interface CubeFaceProps {
  transform: string;
  className?: string;
  hasInset?: boolean;
}

const CubeFace: React.FC<CubeFaceProps> = ({ transform, className = '', hasInset = false }) => (
  <div
    className={cn("absolute inset-0 border flex items-center justify-center", className)}
    style={{ 
      transform,
      // Create the inset look using shadow instead of extra DOM nodes
      boxShadow: hasInset ? 'inset 0 0 20px rgba(0,0,0,0.05)' : 'none' 
    }}
  />
);

interface Cube3DProps {
  scale: number;
  // Tailwind classes for face background
  faceColorClass: string;
  // Tailwind classes for border
  borderColorClass: string;
  duration: string;
  reverse?: boolean;
  hasInset?: boolean;
  solid?: boolean;
  className?: string;
}

const Cube3D: React.FC<Cube3DProps> = ({ 
  scale, 
  faceColorClass,
  borderColorClass,
  duration,
  reverse = false,
  hasInset = false,
  solid = false,
  className = ''
}) => {
  // We use a CSS variable for the size based on the parent container's size
  const style = {
    '--size': `calc(var(--container-size) * ${scale})`,
    width: 'var(--size)',
    height: 'var(--size)',
    animationDuration: duration,
  } as React.CSSProperties;

  // Common face styles
  const faceClasses = cn(faceColorClass, borderColorClass, "transition-colors duration-300");
  // Glass effect for non-solid cubes
  const glassClasses = !solid ? 'backdrop-blur-[2px]' : '';

  return (
    <div 
      className={cn(
        "absolute transform-style-3d will-change-transform",
        reverse 
          ? 'animate-[rotate-cube_30s_linear_infinite_reverse]' 
          : 'animate-[rotate-cube_30s_linear_infinite]',
        className
      )}
      style={style}
    >
      {/* Front */}
      <CubeFace 
        transform="translateZ(calc(var(--size) / 2))" 
        className={cn(faceClasses, glassClasses)} 
        hasInset={hasInset} 
      />
      {/* Back */}
      <CubeFace 
        transform="rotateY(180deg) translateZ(calc(var(--size) / 2))" 
        className={cn(faceClasses, glassClasses)} 
        hasInset={hasInset} 
      />
      {/* Right */}
      <CubeFace 
        transform="rotateY(90deg) translateZ(calc(var(--size) / 2))" 
        className={cn(faceClasses, glassClasses)} 
        hasInset={hasInset} 
      />
      {/* Left */}
      <CubeFace 
        transform="rotateY(-90deg) translateZ(calc(var(--size) / 2))" 
        className={cn(faceClasses, glassClasses)} 
        hasInset={hasInset} 
      />
      {/* Top */}
      <CubeFace 
        transform="rotateX(90deg) translateZ(calc(var(--size) / 2))" 
        className={cn(faceClasses, glassClasses)} 
        hasInset={hasInset} 
      />
      {/* Bottom */}
      <CubeFace 
        transform="rotateX(-90deg) translateZ(calc(var(--size) / 2))" 
        className={cn(faceClasses, glassClasses)} 
        hasInset={hasInset} 
      />
    </div>
  );
};

interface AnimatedCubeProps {
  className?: string;
}

const AnimatedCube: React.FC<AnimatedCubeProps> = ({ className }) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState(200);

  React.useEffect(() => {
    if (!containerRef.current) return;
    
    const observer = new ResizeObserver((entries) => {
      if (entries[0]) {
        const { width, height } = entries[0].contentRect;
        // Use the smaller dimension to ensure it fits in square aspect
        setSize(Math.min(width, height) || width); 
      }
    });

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div 
      ref={containerRef} 
      className={cn(
        "relative flex items-center justify-center perspective-[1000px] aspect-square",
        "w-full h-full min-h-[200px]", // Default dimensions
        className
      )}
      style={{ '--container-size': `${size}px` } as React.CSSProperties}
    >
      {/* Outer Shell: Ghostly, slow moving */}
      <Cube3D 
        scale={0.60}
        faceColorClass="bg-zinc-500/5 dark:bg-zinc-400/5"
        borderColorClass="border-zinc-500/20 dark:border-zinc-400/20"
        duration="60s" 
        hasInset
      />
      
      {/* Middle Layer: More defined, counter-rotating */}
      <Cube3D 
        scale={0.35}
        faceColorClass="bg-zinc-500/10 dark:bg-zinc-400/10"
        borderColorClass="border-zinc-500/40 dark:border-zinc-400/40"
        duration="40s"
        reverse 
        hasInset
      />

      {/* Inner Core: Solid, fast moving, "energy source" */}
      <Cube3D 
        scale={0.15}
        faceColorClass="bg-zinc-600/80 dark:bg-zinc-200/80 shadow-[0_0_15px_rgba(113,113,122,0.5)]"
        borderColorClass="border-zinc-600 dark:border-zinc-200"
        duration="25s"
        solid
      />
    </div>
  );
};

export default AnimatedCube;