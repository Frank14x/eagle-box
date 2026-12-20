import { useState, type ReactNode } from 'react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallback: ReactNode;
}

/** Muestra `fallback` si la imagen no existe o no carga. */
export function SafeImage({ src, alt, className, fallback }: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{fallback}</>;
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}