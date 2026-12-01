import React from 'react';

/**
 * Reusable Logo & LogoMark Component for Petra Cements
 * 
 * Supports:
 * - variant="mark" (default): Red capsule emblem with PETRA
 * - variant="full": Complete brand logo with red capsule PETRA and CEMENTS below
 */
export default function PetraLogoMark({ 
  size = 28, 
  width, 
  height, 
  variant = 'mark', 
  className = '', 
  style = {},
  alt = 'Petra Cements' 
}) {
  if (variant === 'full') {
    const targetWidth = width || (size ? size * 2.45 : 180);
    const targetHeight = height || 'auto';
    return (
      <img
        src="/petra-logo.png"
        alt={alt}
        className={`petra-brand-logo-full ${className}`}
        style={{
          width: targetWidth,
          height: targetHeight,
          maxWidth: '100%',
          objectFit: 'contain',
          display: 'block',
          ...style
        }}
      />
    );
  }

  // Capsule emblem mark
  const markWidth = width || (size ? size * 1.5 : 'auto');
  const markHeight = height || size || 24;

  return (
    <img
      src="/petra-logo-mark.png"
      alt={alt}
      className={`petra-logo-mark ${className}`}
      style={{
        width: markWidth,
        height: markHeight,
        maxWidth: '100%',
        objectFit: 'contain',
        display: 'inline-block',
        ...style
      }}
    />
  );
}

export function PetraLogo({ width = 180, height = 'auto', className = '', style = {}, alt = 'Petra Cements Logo' }) {
  return (
    <PetraLogoMark 
      variant="full" 
      width={width} 
      height={height} 
      className={className} 
      style={style} 
      alt={alt} 
    />
  );
}
