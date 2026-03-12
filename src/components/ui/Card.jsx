export default function Card({ children, className = '', onClick }) {
  return (
    <div
      className={`bg-[#141720] rounded-xl border border-[#1F2937] p-6 ${className}`}
      onClick={onClick}
    >
      {children}
    </div>
  )
}
