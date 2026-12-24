/** Logo for a connector type, on a white tile so it stays visible on the dark selected button. */
export function DbLogo({ type }: { type: string }) {
  return (
    <span className="mr-2 inline-flex h-6 w-6 shrink-0 items-center justify-center bg-white p-0.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/logos/${type.toLowerCase()}.svg`} alt="" className="h-full w-full object-contain" />
    </span>
  );
}
