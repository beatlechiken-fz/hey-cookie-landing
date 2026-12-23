"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";

interface Props extends Omit<ImageProps, "src" | "onError" | "unoptimized"> {
  src: string;
  /** Imagen propia del sitio si la foto no carga de ninguna forma. */
  fallback?: string;
}

/**
 * Foto de producto que nunca se queda rota: si falla la versión optimizada
 * (/_next/image), pide el archivo original directo y, si tampoco carga, muestra
 * la imagen de respaldo.
 */
export default function ProductImage({ src, fallback = "/img/cake-cafe-sm.webp", alt, ...rest }: Props) {
  // El fallo se guarda con su src: si cambia la foto, se vuelve a empezar.
  const [fallo, setFallo] = useState({ src, intento: 0 });
  const intento = fallo.src === src ? fallo.intento : 0;

  return (
    <Image
      {...rest}
      key={`${src}-${intento}`}
      src={intento < 2 ? src : fallback}
      alt={alt}
      unoptimized={intento > 0}
      onError={() => {
        if (intento < 2) setFallo({ src, intento: intento + 1 });
      }}
    />
  );
}
