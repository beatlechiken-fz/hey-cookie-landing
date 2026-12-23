"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";
import { urlFoto } from "@/core/helpers/fotoVariantes";

interface Props extends Omit<ImageProps, "src" | "onError" | "unoptimized"> {
  src: string;
  /** Imagen propia del sitio si la foto no carga de ninguna forma. */
  fallback?: string;
}

/**
 * Foto de producto que nunca se queda rota: pide la copia WebP del ancho que
 * toca (`urlFoto`, sin pasar por el optimizador de Vercel ni gastar su cuota); si
 * falla, el archivo original y, si tampoco carga, la imagen de respaldo.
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
      loader={({ src: s, width }) => urlFoto(s, width)}
      unoptimized={intento > 0}
      onError={() => {
        if (intento < 2) setFallo({ src, intento: intento + 1 });
      }}
    />
  );
}
