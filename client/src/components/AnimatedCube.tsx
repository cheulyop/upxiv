import React from 'react';

const CubeFace: React.FC<{
  transform: string;
  className?: string;
  hasInset?: boolean;
  style?: React.CSSProperties;
}> = ({ transform, className = '', hasInset = false, style }) => (
  <div
    className={`absolute inset-0 border flex items-center justify-center ${className}`}
    style={{ transform, ...style }}
  >
    {hasInset && (
      <div className="w-[70%] h-[70%] border border-inherit opacity-50" />
    )}
  </div>
);

const Cube3D: React.FC<{ 
  size: number; 
  opacity: number; 
  borderOpacity: number; 
  duration: string; 
  reverse?: boolean;
  hasInset?: boolean;
  solid?: boolean;
}> = ({ 
  size, 
  opacity, 
  borderOpacity,
  duration,
  reverse = false,
  hasInset = false,
  solid = false
}) => {
  const half = size / 2;
  const style = {
    width: `${size}px`,
    height: `${size}px`,
  };
  
  // Uniform base color: neutral gray (zinc-500 equivalent: 113, 113, 122)
  // We control "brightness" purely via opacity/alpha.
  const baseColor = "113, 113, 122"; 
  
  const bgColor = `rgba(${baseColor}, ${opacity})`;
  const borderColor = `rgba(${baseColor}, ${borderOpacity})`;

  const faceStyle = { backgroundColor: bgColor, borderColor: borderColor };

  return (
    <div 
      className={`absolute transform-style-3d ${reverse ? 'animate-[rotate-cube_30s_linear_infinite_reverse]' : 'animate-[rotate-cube_30s_linear_infinite]'}`}
      style={{ 
        ...style,
        animationDuration: duration 
      }}
    >
      {/* Front */}
      <CubeFace transform={`translateZ(${half}px)`} style={faceStyle} hasInset={hasInset} />
      {/* Back */}
      <CubeFace transform={`rotateY(180deg) translateZ(${half}px)`} style={faceStyle} hasInset={hasInset} />
      {/* Right */}
      <CubeFace transform={`rotateY(90deg) translateZ(${half}px)`} style={faceStyle} hasInset={hasInset} />
      {/* Left */}
      <CubeFace transform={`rotateY(-90deg) translateZ(${half}px)`} style={faceStyle} hasInset={hasInset} />
      {/* Top */}
      <CubeFace transform={`rotateX(90deg) translateZ(${half}px)`} style={faceStyle} hasInset={hasInset} />
      {/* Bottom */}
      <CubeFace transform={`rotateX(-90deg) translateZ(${half}px)`} style={faceStyle} hasInset={hasInset} />
    </div>
  );
};

const AnimatedCube: React.FC = () => {
  return (
    <div className="relative w-[300px] h-[300px] flex items-center justify-center perspective-[1000px]">
      {/* Outer Shell */}
      <Cube3D 
        size={260} 
        opacity={0.1} 
        borderOpacity={0.4} 
        duration="60s" 
        hasInset
      />
      
      {/* Middle Layer */}
      <Cube3D 
        size={160} 
        opacity={0.2} 
        borderOpacity={0.4} 
        duration="40s"
        reverse 
        hasInset
      />

      {/* Inner Core */}
      <Cube3D 
        size={80} 
        opacity={0.3} 
        borderOpacity={0.8} 
        duration="25s"
        solid
      />
    </div>
  );
};

export default AnimatedCube;
