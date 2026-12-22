import { Fragment } from "react";

/** Editorial emphasis: words wrapped in underscores are set in italic ("Your _counts_"). */
export function Emph({ text }: { text: string }) {
  return (
    <>
      {text.split(/(_[^_]+_)/g).map((part, i) =>
        part.startsWith("_") && part.endsWith("_") ? <em key={i}>{part.slice(1, -1)}</em> : <Fragment key={i}>{part}</Fragment>,
      )}
    </>
  );
}

export const plainText = (text: string) => text.replace(/_/g, "");
