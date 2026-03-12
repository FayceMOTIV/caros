const variants = {
  success: 'bg-[#10B981]/20 text-[#10B981]',
  warning: 'bg-[#F59E0B]/20 text-[#F59E0B]',
  error: 'bg-[#EF4444]/20 text-[#EF4444]',
  info: 'bg-[#2563EB]/20 text-[#2563EB]',
}

export default function Badge({ children, variant = 'info', className = '' }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${variants[variant]} ${className}`}>
      {children}
    </span>
  )
}
