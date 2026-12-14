import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
const LanguageContext = createContext({
  en: false,
  toggle: () => {},
  t: (ar: string, en: string) => ar,
});
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [en, setEn] = useState(
    () => localStorage.getItem("athar-language") === "en"
  );
  useEffect(() => {
    document.documentElement.lang = en ? "en" : "ar";
    document.documentElement.dir = en ? "ltr" : "rtl";
    localStorage.setItem("athar-language", en ? "en" : "ar");
  }, [en]);
  return (
    <LanguageContext.Provider
      value={{
        en,
        toggle: () => setEn(v => !v),
        t: (ar, english) => (en ? english : ar),
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}
export const useLanguage = () => useContext(LanguageContext);
