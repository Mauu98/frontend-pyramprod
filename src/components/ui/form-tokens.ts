// Non-component exports — keep here for Vite Fast Refresh compatibility

// Soft filled style: field background, transparent border; green border + ring only on focus.
export const inputBase = [
  'h-[38px] w-full rounded-[3px] px-3',
  'border border-[#D3D8D0] bg-white hover:border-[#B9C0B6]',
  'text-[14px] text-[#141A15]',
  'placeholder:text-[#646D67]',
  'transition-colors duration-150',
  'focus:border-[#2C6B2F] focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-[#2C6B2F]/15',
].join(' ')

export const textareaBase = [
  'w-full resize-none rounded-[3px] px-3 py-2',
  'border border-[#D3D8D0] bg-white hover:border-[#B9C0B6]',
  'text-[14px] text-[#141A15] leading-relaxed',
  'placeholder:text-[#646D67]',
  'transition-colors duration-150',
  'focus:border-[#2C6B2F] focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-[#2C6B2F]/15',
].join(' ')

export const inputError = [
  'border-red-400 bg-red-50/40 hover:bg-red-50/60',
  'focus:border-red-500 focus:ring-red-500/10',
].join(' ')
