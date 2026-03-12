import Spinner from './Spinner'

const variants = {
  primary: 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white',
  secondary: 'bg-[#1F2937] hover:bg-[#374151] text-[#F9FAFB]',
  danger: 'bg-[#EF4444] hover:bg-[#DC2626] text-white',
  ghost: 'bg-transparent hover:bg-[#1F2937] text-[#9CA3AF]',
}

export default function Button({ children, variant = 'primary', loading = false, disabled, className = '', ...props }) {
  return (
    <button
      className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${variants[variant]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Spinner size="sm" />}
      {children}
    </button>
  )
}
