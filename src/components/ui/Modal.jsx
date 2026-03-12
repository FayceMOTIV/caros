import Button from './Button'

export default function Modal({ open, onClose, title, children, footer }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-[#141720] border border-[#1F2937] rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto mx-4">
        <div className="flex items-center justify-between p-6 border-b border-[#1F2937]">
          <h2 className="text-lg font-semibold text-[#F9FAFB]">{title}</h2>
          <button onClick={onClose} className="text-[#9CA3AF] hover:text-[#F9FAFB]">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="p-6">{children}</div>
        {footer && <div className="flex justify-end gap-3 p-6 border-t border-[#1F2937]">{footer}</div>}
      </div>
    </div>
  )
}
