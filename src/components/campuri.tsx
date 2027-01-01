import type { ComponentProps, ReactNode } from 'react'

type P = { eticheta: string; ajutor?: ReactNode; className?: string }
export const Camp = ({ eticheta, ajutor, className, ...r }: P & ComponentProps<'input'>) => (
  <label className={`block ${className ?? ''}`}><span className="eticheta">{eticheta}</span><input className="camp" {...r} />{ajutor && <span className="mt-1 block text-sm text-stins">{ajutor}</span>}</label>
)
export const Text = ({ eticheta, ajutor, className, ...r }: P & ComponentProps<'textarea'>) => (
  <label className={`block ${className ?? ''}`}><span className="eticheta">{eticheta}</span><textarea className="camp" rows={3} {...r} />{ajutor && <span className="mt-1 block text-sm text-stins">{ajutor}</span>}</label>
)
export const Alege = ({ eticheta, ajutor, className, children, ...r }: P & ComponentProps<'select'>) => (
  <label className={`block ${className ?? ''}`}><span className="eticheta">{eticheta}</span><select className="camp" {...r}>{children}</select>{ajutor && <span className="mt-1 block text-sm text-stins">{ajutor}</span>}</label>
)
export const Bifa = ({ eticheta, className, ...r }: P & ComponentProps<'input'>) => (
  <label className={`flex items-center gap-2.5 ${className ?? ''}`}><input type="checkbox" className="bifa" {...r} /><span>{eticheta}</span></label>
)
