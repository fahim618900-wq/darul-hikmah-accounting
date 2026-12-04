// মাদ্রাসার সব শ্রেণি — এই তালিকাই সব জায়গায় (শিক্ষক বরাদ্দ, ফর্ম, হাজিরা) ব্যবহার হবে।
// নতুন শ্রেণি যোগ করতে চাইলে শুধু এখানে যোগ করুন।
export const CLASSES = [
  "প্লে", "নার্সারি", "প্রথম", "দ্বিতীয়", "তৃতীয়", "চতুর্থ", "পঞ্চম",
  "ষষ্ঠ", "সপ্তম", "অষ্টম", "নবম", "দশম", "নূরানী", "নাযেরা", "হিফয",
];

export function sortClasses(names: string[]): string[] {
  return [...names].sort((a, b) => {
    const ia = CLASSES.indexOf(a);
    const ib = CLASSES.indexOf(b);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  });
}
