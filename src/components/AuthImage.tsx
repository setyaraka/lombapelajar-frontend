import { useState } from "react";
import { useFileUrl } from "../hooks/useFileUrl";

type Props = {
  fileKey: string;
  alt: string;
  className?: string;
  // Klik gambar untuk melihat ukuran penuh
  zoomable?: boolean;
};

export default function AuthImage({ fileKey, alt, className, zoomable }: Props) {
  const url = useFileUrl(fileKey);
  const [zoomed, setZoomed] = useState(false);

  if (!url)
    return <div className={`auth-image-loading ${className ?? ""}`} aria-label="Memuat gambar" />;

  return (
    <>
      <img
        src={url}
        alt={alt}
        className={`${className ?? ""}${zoomable ? " zoomable" : ""}`}
        onClick={zoomable ? () => setZoomed(true) : undefined}
      />
      {zoomed && (
        <div className="image-viewer" onClick={() => setZoomed(false)}>
          <img src={url} alt={alt} />
        </div>
      )}
    </>
  );
}
