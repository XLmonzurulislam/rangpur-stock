import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
const words: Record<string, string> = { Market: "বাজার", Trade: "লেনদেন", Portfolio: "পোর্টফোলিও", News: "সংবাদ", Company: "কোম্পানি", "My Company": "আমার কোম্পানি", "Sell Balance": "বিক্রয় ব্যালেন্স", "Total Earnings": "মোট আয়", "Request Payout": "পেমেন্ট আবেদন", "Stock Requests": "শেয়ার আবেদন", "Create Stock": "শেয়ার তৈরি", "Payout Setup": "পেমেন্ট তথ্য", "Save Payout Setup": "পেমেন্ট তথ্য সংরক্ষণ", "Notifications": "বিজ্ঞপ্তি", "No notifications yet.": "এখনো কোনো বিজ্ঞপ্তি নেই।", "Mark all read": "সব পড়া হয়েছে", "Statements": "স্টেটমেন্ট", "Prepare PDF": "পিডিএফ তৈরি", "Download PDF": "পিডিএফ ডাউনলোড", "My Watchlist": "আমার ওয়াচলিস্ট", "All Stocks": "সব শেয়ার" };
type Preferences = { dark: boolean; language: "en" | "bn"; toggleDark: () => void; toggleLanguage: () => void; t: (text: string) => string };
const Context = createContext<Preferences>({ dark: false, language: "en", toggleDark: () => {}, toggleLanguage: () => {}, t: (s) => s });
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(false);
  const [language, setLanguage] = useState<"en" | "bn">("en");
  const [ready, setReady] = useState(false);
  useEffect(() => { try { setDark(localStorage.getItem("rangpur-theme") === "dark"); setLanguage(localStorage.getItem("rangpur-language") === "bn" ? "bn" : "en"); } catch {} setReady(true); }, []);
  useEffect(() => { if (!ready) return; document.documentElement.classList.toggle("dark", dark); document.documentElement.lang = language; try { localStorage.setItem("rangpur-theme", dark ? "dark" : "light"); localStorage.setItem("rangpur-language", language); } catch {} }, [dark, language, ready]);
  return <Context.Provider value={{ dark, language, toggleDark: () => setDark((v) => !v), toggleLanguage: () => setLanguage((v) => v === "en" ? "bn" : "en"), t: (s) => language === "bn" ? words[s] ?? s : s }}>{children}</Context.Provider>;
}
export function usePreferences() { return useContext(Context); }
