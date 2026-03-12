export default function Input({ label, error, className = '', ...props }) {
  return (
    <div className={className}>
      {label && <label className="block text-sm font-medium text-[#9CA3AF] mb-1">{label}</label>}
      <input
        className={`w-full bg-[#090A0F] border ${error ? 'border-[#EF4444]' : 'border-[#1F2937]'} rounded-lg px-3 py-2 text-[#F9FAFB] placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent text-sm`}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-[#EF4444]">{error}</p>}
    </div>
  )
}
