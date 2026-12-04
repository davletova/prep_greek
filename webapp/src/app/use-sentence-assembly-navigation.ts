import { useEffect, useState } from "react";
import {
  sentenceAssemblyHash,
  sentenceAssemblyPathFromHash,
} from "./sentence-assembly-navigation.ts";

function currentPath(): string[] {
  return typeof window === "undefined"
    ? []
    : (sentenceAssemblyPathFromHash(window.location.hash) ?? [""]);
}

export function useSentenceAssemblyNavigation() {
  const [path, setPath] = useState<string[]>(currentPath);
  useEffect(() => {
    const onHashChange = () => setPath(currentPath());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const navigate = (nextPath: string[], replace = false) => {
    const hash = sentenceAssemblyHash(nextPath);
    if (replace) window.history.replaceState(null, "", hash);
    else if (window.location.hash !== hash) window.location.hash = hash;
    setPath(nextPath);
  };
  return { path, navigate };
}
