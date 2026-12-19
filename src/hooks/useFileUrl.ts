import { useEffect, useState } from "react";
import api from "../api/axios";

// /files/* di backend wajib login (header Authorization), sedangkan <img src>
// biasa tidak mengirim header itu. Jadi file diambil lewat instance api (bawa
// token) lalu dipakai sebagai blob URL. null = belum ada / masih dimuat / gagal.
export function useFileUrl(fileKey: string | null | undefined) {
  // Disimpan bersama key-nya, supaya URL milik key lama tidak ikut tampil
  // saat key berganti (tanpa perlu reset state di dalam effect)
  const [loaded, setLoaded] = useState<{ key: string; url: string } | null>(null);

  useEffect(() => {
    if (!fileKey) return;
    let objectUrl: string | null = null;
    let cancelled = false;
    api
      .get<Blob>(`/files/${fileKey}`, { responseType: "blob" })
      .then((res) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(res.data);
        setLoaded({ key: fileKey, url: objectUrl });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fileKey]);

  return fileKey && loaded?.key === fileKey ? loaded.url : null;
}
