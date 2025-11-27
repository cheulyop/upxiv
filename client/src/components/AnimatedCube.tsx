import React from 'react';

const AnimatedCube: React.FC = () => {
  return (
    <div className="relative w-[300px] h-[300px] flex items-center justify-center opacity-90">
      {/* Outer Ring - Dashed */}
      <div className="absolute border border-foreground/20 w-[260px] h-[260px] rounded-full animate-[spin_60s_linear_infinite] border-dashed" />
      
      {/* Large Square - Slow Rotate */}
      <div className="absolute border border-foreground/30 w-[200px] h-[200px] rounded-3xl animate-[spin_30s_linear_infinite]" />
      
      {/* Medium Square - Reverse Faster */}
      <div className="absolute border border-foreground/40 w-[140px] h-[140px] rounded-2xl animate-[spin_20s_linear_infinite_reverse] opacity-80" />
      
      {/* Small Square - Offset Rotate */}
      <div className="absolute border border-foreground/50 w-[80px] h-[80px] rounded-xl animate-[spin_10s_linear_infinite] opacity-60" />
      
      {/* Core - Pulse */}
      <div className="absolute w-4 h-4 bg-foreground rounded-full animate-pulse shadow-xl shadow-foreground/20" />
    </div>
  );
};

export default AnimatedCube;