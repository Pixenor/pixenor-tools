import { useOptions } from "../lib/look";
import { HeaderLink } from "../lib/route";

/** The message at the top of every page, when the admin panel has one */
export default function Notice() {
  const options = useOptions();
  const text = options.text("notice.text");
  const link = options.text("notice.link");
  if (!text) return null;
  return (
    <p className="bg-indigo-600 px-5 py-2 text-center text-[15px] text-white">
      {/^(\/|https?:\/\/)/.test(link) ? <HeaderLink href={link} className="underline">{text}</HeaderLink> : text}
    </p>
  );
}
