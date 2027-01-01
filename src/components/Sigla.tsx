/** Sigla pe fundalul potrivit temei. */
export function Sigla({ className = 'h-5' }: { className?: string }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/sigla-pe-inchis.png" alt="Marmorex" className={`${className} w-auto in-data-[tema=luminos]:hidden`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/sigla-pe-deschis.png" alt="Marmorex" className={`${className} hidden w-auto in-data-[tema=luminos]:block`} />
    </>
  )
}
