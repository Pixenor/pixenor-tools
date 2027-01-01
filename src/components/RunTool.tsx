import { Suspense } from "react";
import { countUse } from "../lib/usage";
import { OfferOffice } from "./Office";
import type { Tool } from "../tools/registry";

/** The tool itself. Loads its code when it is opened, and counts it as used at the first action. */
export default function RunTool({ tool }: { tool: Tool }) {
  const used = () => countUse(tool.id);
  const loading = <p className="py-20 text-center text-slate-500">Loading tool…</p>;
  if (import.meta.env.SSR) return loading;
  return (
    <Suspense fallback={loading}>
      <div onClickCapture={used} onChangeCapture={used} onDropCapture={used} onPasteCapture={used}>
        <tool.Component key={tool.id} />
      </div>
      <OfferOffice />
    </Suspense>
  );
}
