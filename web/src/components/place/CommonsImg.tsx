'use client';
// A Commons photo from the CDN at the size it's shown (plus a 2x version for sharp screens).
// If that size doesn't exist (image smaller than asked), fall back to the Special:FilePath redirect.

import { useState } from 'react';
import { commonsRedirect, commonsThumb, srcFor } from '@/lib/places';

type Props = Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src' | 'width'> & {
  img: string;
  /** Width the image is displayed at, in CSS pixels. */
  width: number;
};

export default function CommonsImg({ img, width, sizes: sizesProp, alt = '', ...rest }: Props) {
  const [fallback, setFallback] = useState(false);
  const { src, srcSet, sizes } = fallback
    ? { src: commonsRedirect(img, width * 2), srcSet: undefined, sizes: undefined }
    : srcFor((w) => commonsThumb(img, w), width, sizesProp);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} srcSet={srcSet} sizes={sizes} decoding="async" onError={() => !fallback && setFallback(true)} alt={alt} {...rest} />
  );
}
