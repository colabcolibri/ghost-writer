// The public reader is built explicitly. API failures never switch editions.
export const isShowcase = import.meta.env.MODE === 'showcase'
