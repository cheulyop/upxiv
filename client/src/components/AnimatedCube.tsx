import React from 'react';

const AnimatedCube: React.FC = () => {
  return (
    <div className="cube-scene">
      {/* Large Cube */}
      <div 
        className="cube cube-large absolute" 
        style={{ '--size': '200px' } as React.CSSProperties}
      >
        <div className="cube-face front"></div>
        <div className="cube-face back"></div>
        <div className="cube-face right"></div>
        <div className="cube-face left"></div>
        <div className="cube-face top"></div>
        <div className="cube-face bottom"></div>
      </div>

      {/* Medium Cube */}
      <div 
        className="cube cube-medium absolute" 
        style={{ '--size': '140px' } as React.CSSProperties}
      >
        <div className="cube-face front"></div>
        <div className="cube-face back"></div>
        <div className="cube-face right"></div>
        <div className="cube-face left"></div>
        <div className="cube-face top"></div>
        <div className="cube-face bottom"></div>
      </div>

      {/* Small Cube */}
      <div 
        className="cube cube-small absolute" 
        style={{ '--size': '80px' } as React.CSSProperties}
      >
        <div className="cube-face front"></div>
        <div className="cube-face back"></div>
        <div className="cube-face right"></div>
        <div className="cube-face left"></div>
        <div className="cube-face top"></div>
        <div className="cube-face bottom"></div>
      </div>
    </div>
  );
};

export default AnimatedCube;
