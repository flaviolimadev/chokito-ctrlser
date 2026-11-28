import { useEffect } from "react";
import { tituloDaPagina } from "@/lib/brand";

export function usePageTitle(title?: string) {
  useEffect(() => {
    const previous = document.title;
    document.title = tituloDaPagina(title);
    return () => {
      document.title = previous;
    };
  }, [title]);
}
